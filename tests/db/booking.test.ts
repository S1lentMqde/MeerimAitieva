import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  asRole,
  bishkekDatePlus,
  bishkekInstant,
  createTestDb,
  createUser,
  expectDbError,
  type TestDb,
} from "./harness";

let db: TestDb;
let masterId: string;
let master2Id: string;
let serviceId: string;
let adminId: string;
let userId: string;
let day: string; // рабочий день через 7 дней

type Slot = { starts_at: string };

async function slots(date = day, m = masterId, s = serviceId): Promise<string[]> {
  const res = await db.query<Slot>(
    `select to_char(starts_at at time zone 'Asia/Bishkek', 'HH24:MI') as starts_at
       from public.get_available_slots($1, $2, $3::date)`,
    [m, s, date],
  );
  return res.rows.map((r) => r.starts_at);
}

async function hold(time: string, phone = "+996700000001", date = day, m = masterId) {
  const startsAt = await bishkekInstant(db, date, time);
  const res = await db.query<{ booking_id: string; public_token: string; hold_expires_at: string }>(
    `select * from public.create_booking_hold($1, $2, $3::timestamptz, 'Алина', $4, null)`,
    [m, serviceId, startsAt, phone],
  );
  return res.rows[0];
}

async function asAdmin<T>(fn: () => Promise<T>) {
  return asRole(db, "authenticated", adminId, fn);
}

beforeAll(async () => {
  db = await createTestDb();
  adminId = await createUser(db, "admin@example.com", true);
  userId = await createUser(db, "user@example.com", false);
  day = await bishkekDatePlus(db, 7);
});

afterAll(async () => {
  await db.close();
});

beforeEach(async () => {
  await db.exec(`
    delete from public.bookings;
    delete from public.clients;
    delete from public.notification_outbox;
    delete from public.master_services;
    delete from public.master_working_hours;
    delete from public.master_breaks;
    delete from public.master_time_off;
    delete from public.masters;
    update public.booking_settings set slot_step_min = 30, buffer_min = 0, min_lead_minutes = 0,
      max_days_ahead = 60, max_active_per_phone = 3;
    update public.payment_settings set hold_minutes = 30;
  `);
  const m = await db.query<{ id: string }>(
    `insert into public.masters (slug, full_name) values ('m1', 'Мастер Один') returning id`,
  );
  masterId = m.rows[0].id;
  const m2 = await db.query<{ id: string }>(
    `insert into public.masters (slug, full_name) values ('m2', 'Мастер Два') returning id`,
  );
  master2Id = m2.rows[0].id;
  const s = await db.query<{ id: string }>(
    `update public.services set price_kgs = 5000, duration_min = 120, is_active = true
      where slug = 'permanent-brows' returning id`,
  );
  serviceId = s.rows[0].id;
  await db.query(
    `insert into public.master_services (master_id, service_id) values ($1, $2), ($3, $2)`,
    [masterId, serviceId, master2Id],
  );
  // 09:00–18:00 все дни недели для обоих мастеров
  await db.query(
    `insert into public.master_working_hours (master_id, weekday, start_time, end_time)
     select m, d, '09:00', '18:00' from unnest(array[$1::uuid, $2::uuid]) m, generate_series(1, 7) d`,
    [masterId, master2Id],
  );
});

describe("миграции и начальные данные", () => {
  it("создают 10 услуг без цен (кроме изменённой в тесте)", async () => {
    const res = await db.query<{ n: number; without_price: number }>(
      `select count(*)::int as n, count(*) filter (where price_kgs is null)::int as without_price from public.services`,
    );
    expect(res.rows[0].n).toBe(10);
    expect(res.rows[0].without_price).toBe(9);
  });

  it("часовой пояс Asia/Bishkek: 09:00 локально = 03:00 UTC", async () => {
    const t = await bishkekInstant(db, "2026-12-01", "09:00");
    expect(t).toBe("2026-12-01 03:00:00+00");
  });
});

describe("расчёт свободного времени", () => {
  it("учитывает длительность процедуры: последний старт 16:00 при окончании дня в 18:00", async () => {
    const s = await slots();
    expect(s[0]).toBe("09:00");
    expect(s.at(-1)).toBe("16:00");
    expect(s).toHaveLength(15);
  });

  it("запись 12:00–14:00 блокирует все пересекающиеся старты", async () => {
    await hold("12:00");
    const s = await slots();
    for (const t of ["10:30", "11:00", "11:30", "12:00", "12:30", "13:00", "13:30"]) {
      expect(s).not.toContain(t);
    }
    expect(s).toContain("10:00"); // заканчивается ровно в 12:00
    expect(s).toContain("14:00"); // начинается ровно в 14:00
  });

  it("не показывает мастеров/время для услуги без цены", async () => {
    await db.query(`update public.services set price_kgs = null where id = $1`, [serviceId]);
    expect(await slots()).toHaveLength(0);
    const masters = await db.query<{ bookable: boolean }>(
      `select bookable from public.get_service_masters($1)`,
      [serviceId],
    );
    expect(masters.rows.every((r) => r.bookable === false)).toBe(true);
  });

  it("не показывает время мастеру, которому не назначена услуга", async () => {
    await db.query(`delete from public.master_services where master_id = $1`, [master2Id]);
    expect(await slots(day, master2Id)).toHaveLength(0);
    const masters = await db.query<{ master_id: string }>(
      `select master_id from public.get_service_masters($1)`,
      [serviceId],
    );
    expect(masters.rows.map((r) => r.master_id)).toEqual([masterId]);
  });

  it("индивидуальная длительность мастера", async () => {
    await db.query(
      `update public.master_services set duration_override_min = 60 where master_id = $1`,
      [masterId],
    );
    expect((await slots()).at(-1)).toBe("17:00");
  });

  it("перерыв исключает пересекающиеся интервалы", async () => {
    await db.query(
      `insert into public.master_breaks (master_id, weekday, start_time, end_time)
       values ($1, extract(isodow from $2::date), '13:00', '14:00')`,
      [masterId, day],
    );
    const s = await slots();
    expect(s).toContain("11:00"); // 11:00–13:00
    expect(s).not.toContain("11:30");
    expect(s).not.toContain("13:30");
    expect(s).toContain("14:00");
  });

  it("отпуск, выходной и полное закрытие делают день недоступным", async () => {
    for (const kind of ["vacation", "day_off", "closed"]) {
      await db.query(`delete from public.master_time_off`);
      await db.query(
        `insert into public.master_time_off (master_id, kind, start_date, end_date)
         values ($1, $2, $3::date - 1, $3::date + 1)`,
        [masterId, kind, day],
      );
      expect(await slots()).toHaveLength(0);
    }
  });

  it("частичное закрытие и особые часы", async () => {
    await db.query(
      `insert into public.master_time_off (master_id, kind, start_date, end_date, start_time, end_time)
       values ($1, 'custom_hours', $2, $2, '12:00', '16:00')`,
      [masterId, day],
    );
    expect(await slots()).toEqual(["12:00", "12:30", "13:00", "13:30", "14:00"]);

    await db.query(
      `insert into public.master_time_off (master_id, kind, start_date, end_date, start_time, end_time)
       values ($1, 'closed', $2, $2, '12:00', '13:00')`,
      [masterId, day],
    );
    expect(await slots()).toEqual(["13:00", "13:30", "14:00"]);
  });

  it("выходной день недели без графика", async () => {
    await db.query(
      `delete from public.master_working_hours where master_id = $1 and weekday = extract(isodow from $2::date)`,
      [masterId, day],
    );
    expect(await slots()).toHaveLength(0);
  });

  it("технический перерыв после процедуры", async () => {
    await db.query(`update public.booking_settings set buffer_min = 30`);
    await hold("12:00");
    const s = await slots();
    expect(s).not.toContain("14:00");
    expect(s).toContain("14:30");
    expect(s).not.toContain("10:00"); // 10:00–12:00 + 30 мин перерыва заходит на 12:00
    expect(s).toContain("09:30");
  });

  it("горизонт записи и прошедшие даты", async () => {
    await db.query(`update public.booking_settings set max_days_ahead = 5`);
    expect(await slots()).toHaveLength(0);
    expect(await slots(await bishkekDatePlus(db, -1))).toHaveLength(0);
  });

  it("минимальное время до записи", async () => {
    await db.query(`update public.booking_settings set min_lead_minutes = 10080`); // 7 дней
    const later = await bishkekDatePlus(db, 8);
    expect(await slots(later)).toHaveLength(15);
    const earlier = await bishkekDatePlus(db, 6);
    expect(await slots(earlier)).toHaveLength(0);
  });

  it("доступные даты исключают отпуск", async () => {
    await db.query(
      `insert into public.master_time_off (master_id, kind, start_date, end_date) values ($1, 'vacation', $2, $2)`,
      [masterId, day],
    );
    const from = await bishkekDatePlus(db, 5);
    const to = await bishkekDatePlus(db, 9);
    const res = await db.query<{ d: string }>(
      `select to_char(d, 'YYYY-MM-DD') as d from public.get_available_dates($1, $2, $3::date, $4::date) d`,
      [masterId, serviceId, from, to],
    );
    const dates = res.rows.map((r) => r.d);
    expect(dates).toHaveLength(4);
    expect(dates).not.toContain(day);
  });
});

describe("защита от двойной записи", () => {
  it("вторая бронь на пересекающееся время отклоняется", async () => {
    await hold("12:00");
    await expectDbError(hold("13:00", "+996700000002"), "SLOT_UNAVAILABLE");
    await expectDbError(hold("12:00", "+996700000003"), "SLOT_UNAVAILABLE");
  });

  it("смежная запись (14:00 после 12:00–14:00) разрешена", async () => {
    await hold("12:00");
    await hold("14:00", "+996700000002");
  });

  it("у другого мастера то же время свободно", async () => {
    await hold("12:00");
    await hold("12:00", "+996700000002", day, master2Id);
  });

  it("ограничение PostgreSQL срабатывает даже при прямой вставке в обход функций", async () => {
    const b = await hold("12:00");
    const row = await db.query<{ client_id: string }>(
      `select client_id from public.bookings where id = $1`,
      [b.booking_id],
    );
    const start = await bishkekInstant(db, day, "13:00");
    await expectDbError(
      db.query(
        `insert into public.bookings (client_id, master_id, service_id, starts_at, ends_at, blocks_until,
           duration_min, price_kgs, service_name, master_name, client_name, client_phone, status, hold_expires_at)
         values ($1, $2, $3, $4::timestamptz, $4::timestamptz + interval '1 hour', $4::timestamptz + interval '1 hour',
           60, 0, 'x', 'x', 'x', '+996700000009', 'confirmed', null)`,
        [row.rows[0].client_id, masterId, serviceId, start],
      ),
      "bookings_no_overlap",
    );
  });

  it("нельзя забронировать время, которого нет в списке слотов (вне графика / не на сетке)", async () => {
    await expectDbError(hold("08:00"), "SLOT_UNAVAILABLE");
    await expectDbError(hold("17:00"), "SLOT_UNAVAILABLE"); // 17:00–19:00 выходит за 18:00
    await expectDbError(hold("12:10"), "SLOT_UNAVAILABLE");
  });

  it("лимит активных неоплаченных броней на один номер", async () => {
    await db.query(`update public.booking_settings set max_active_per_phone = 2`);
    await hold("09:00");
    await hold("11:00");
    await expectDbError(hold("14:00"), "TOO_MANY_ACTIVE_BOOKINGS");
  });

  it("цена и длительность берутся из базы, создаются оплата, история и уведомления", async () => {
    await db.query(
      `update public.master_services set price_override_kgs = 7000 where master_id = $1`,
      [masterId],
    );
    const b = await hold("12:00");
    expect(b.public_token).toMatch(/^[0-9a-f]{64}$/);
    const res = await db.query<{ price_kgs: number; amount_kgs: number; status: string; pstatus: string }>(
      `select b.price_kgs, p.amount_kgs, b.status, p.status as pstatus
         from public.bookings b join public.payments p on p.booking_id = b.id where b.id = $1`,
      [b.booking_id],
    );
    expect(res.rows[0]).toEqual({ price_kgs: 7000, amount_kgs: 7000, status: "held", pstatus: "pending" });
    const outbox = await db.query<{ event_type: string }>(
      `select event_type from public.notification_outbox order by id`,
    );
    expect(outbox.rows.map((r) => r.event_type)).toEqual(["booking_created", "client_created"]);
  });
});

describe("временная бронь", () => {
  it("просроченная бронь освобождает время и помечается expired", async () => {
    const first = await hold("12:00");
    await db.query(
      `update public.bookings set hold_expires_at = now() - interval '1 minute' where id = $1`,
      [first.booking_id],
    );
    expect(await slots()).toContain("12:00");
    await hold("12:00", "+996700000002");
    const st = await db.query<{ status: string }>(`select status from public.bookings where id = $1`, [
      first.booking_id,
    ]);
    expect(st.rows[0].status).toBe("expired");
  });

  it("expire_holds() освобождает все просроченные брони", async () => {
    const b = await hold("12:00");
    await db.query(`update public.bookings set hold_expires_at = now() - interval '1 second'`);
    const res = await db.query<{ n: number }>(`select public.expire_holds() as n`);
    expect(res.rows[0].n).toBe(1);
    const h = await db.query<{ action: string }>(
      `select action from public.booking_history where booking_id = $1 order by id`,
      [b.booking_id],
    );
    expect(h.rows.map((r) => r.action)).toEqual(["created", "hold_expired"]);
  });

  it("время резервирования берётся из настроек", async () => {
    await db.query(`update public.payment_settings set hold_minutes = 15`);
    const b = await hold("12:00");
    const res = await db.query<{ mins: number }>(
      `select round(extract(epoch from (hold_expires_at - created_at)) / 60)::int as mins from public.bookings where id = $1`,
      [b.booking_id],
    );
    expect(res.rows[0].mins).toBe(15);
  });
});

describe("оплата", () => {
  it("«Я оплатил» переводит в awaiting_verification, повторно — идемпотентно", async () => {
    const b = await hold("12:00");
    const r1 = await db.query<{ r: string }>(`select public.report_payment($1) as r`, [b.public_token]);
    expect(r1.rows[0].r).toBe("reported");
    const r2 = await db.query<{ r: string }>(`select public.report_payment($1) as r`, [b.public_token]);
    expect(r2.rows[0].r).toBe("already_reported");
    const st = await db.query<{ bs: string; ps: string }>(
      `select b.status as bs, p.status as ps from public.bookings b join public.payments p on p.booking_id = b.id where b.id = $1`,
      [b.booking_id],
    );
    expect(st.rows[0]).toEqual({ bs: "awaiting_verification", ps: "awaiting_verification" });
  });

  it("«Я оплатил» после истечения брони: оплата уходит на проверку, время не удерживается", async () => {
    const b = await hold("12:00");
    await db.query(`update public.bookings set hold_expires_at = now() - interval '1 minute' where id = $1`, [
      b.booking_id,
    ]);
    const r = await db.query<{ r: string }>(`select public.report_payment($1) as r`, [b.public_token]);
    expect(r.rows[0].r).toBe("reported_late");
    const st = await db.query<{ bs: string; ps: string }>(
      `select b.status as bs, p.status as ps from public.bookings b join public.payments p on p.booking_id = b.id where b.id = $1`,
      [b.booking_id],
    );
    expect(st.rows[0]).toEqual({ bs: "expired", ps: "awaiting_verification" });
    expect(await slots()).toContain("12:00");
    const again = await db.query<{ r: string }>(`select public.report_payment($1) as r`, [b.public_token]);
    expect(again.rows[0].r).toBe("already_reported");

    // Время свободно — администратор может подтвердить запоздавшую оплату
    await asAdmin(() => db.query(`select public.admin_confirm_payment($1)`, [b.booking_id]));
    expect(await slots()).not.toContain("12:00");
  });

  it("сообщение об оплате продолжает удерживать время после окончания брони", async () => {
    const b = await hold("12:00");
    await db.query(`select public.report_payment($1)`, [b.public_token]);
    await db.query(`update public.bookings set hold_expires_at = now() - interval '1 minute' where id = $1`, [
      b.booking_id,
    ]);
    await db.query(`select public.expire_holds()`);
    expect(await slots()).not.toContain("12:00");
  });

  it("подтверждение оплаты: только администратор и только один раз", async () => {
    const b = await hold("12:00");
    await db.query(`select public.report_payment($1)`, [b.public_token]);

    await asRole(db, "authenticated", userId, () =>
      expectDbError(db.query(`select public.admin_confirm_payment($1)`, [b.booking_id]), "FORBIDDEN"),
    );

    await asAdmin(() => db.query(`select public.admin_confirm_payment($1)`, [b.booking_id]));
    const st = await db.query<{ bs: string; ps: string; verified_by: string }>(
      `select b.status as bs, p.status as ps, p.verified_by from public.bookings b
         join public.payments p on p.booking_id = b.id where b.id = $1`,
      [b.booking_id],
    );
    expect(st.rows[0]).toEqual({ bs: "confirmed", ps: "paid", verified_by: adminId });

    await asAdmin(() =>
      expectDbError(db.query(`select public.admin_confirm_payment($1)`, [b.booking_id]), "ALREADY_PAID"),
    );
  });

  it("подтверждение оплаты истёкшей брони невозможно, если время уже занято", async () => {
    const b = await hold("12:00");
    await db.query(`update public.bookings set hold_expires_at = now() - interval '1 minute' where id = $1`, [
      b.booking_id,
    ]);
    await hold("12:00", "+996700000002"); // другой клиент занял время
    await asAdmin(() =>
      expectDbError(db.query(`select public.admin_confirm_payment($1)`, [b.booking_id]), "SLOT_UNAVAILABLE"),
    );
  });

  it("отклонение оплаты отменяет запись и освобождает время", async () => {
    const b = await hold("12:00");
    await db.query(`select public.report_payment($1)`, [b.public_token]);
    await asAdmin(() => db.query(`select public.admin_reject_payment($1, 'Нет поступления')`, [b.booking_id]));
    const st = await db.query<{ bs: string; ps: string; reason: string }>(
      `select b.status as bs, p.status as ps, p.rejection_reason as reason from public.bookings b
         join public.payments p on p.booking_id = b.id where b.id = $1`,
      [b.booking_id],
    );
    expect(st.rows[0]).toEqual({ bs: "cancelled", ps: "rejected", reason: "Нет поступления" });
    expect(await slots()).toContain("12:00");
  });

  it("возврат возможен только для оплаченной записи", async () => {
    const b = await hold("12:00");
    await asAdmin(() =>
      expectDbError(db.query(`select public.admin_refund_payment($1, null)`, [b.booking_id]), "INVALID_STATE"),
    );
    await asAdmin(() => db.query(`select public.admin_confirm_payment($1)`, [b.booking_id]));
    await asAdmin(() => db.query(`select public.admin_refund_payment($1, 'Клиент отменил')`, [b.booking_id]));
    const st = await db.query<{ bs: string; ps: string }>(
      `select b.status as bs, p.status as ps from public.bookings b join public.payments p on p.booking_id = b.id where b.id = $1`,
      [b.booking_id],
    );
    expect(st.rows[0]).toEqual({ bs: "cancelled", ps: "refunded" });
  });

  it("публичные данные записи: маскированный телефон, неверный токен — null", async () => {
    const b = await hold("12:00");
    const res = await db.query<{ j: Record<string, unknown> }>(`select public.get_booking_public($1) as j`, [
      b.public_token,
    ]);
    expect(res.rows[0].j.client_phone_masked).toBe("+996 *** *** 001");
    expect(res.rows[0].j.status).toBe("held");
    expect(res.rows[0].j).not.toHaveProperty("client_phone");
    const bad = await db.query<{ j: unknown }>(`select public.get_booking_public('nope') as j`);
    expect(bad.rows[0].j).toBeNull();
  });
});

describe("перенос и отмена", () => {
  it("перенос на занятое время отклоняется, на свободное — выполняется", async () => {
    const a = await hold("12:00");
    await hold("15:00", "+996700000002");
    await asAdmin(() => db.query(`select public.admin_confirm_payment($1)`, [a.booking_id]));

    const busy = await bishkekInstant(db, day, "14:00"); // 14:00–16:00 пересекает 15:00
    await asAdmin(() =>
      expectDbError(
        db.query(`select public.admin_reschedule_booking($1, $2::timestamptz, null)`, [a.booking_id, busy]),
        "SLOT_UNAVAILABLE",
      ),
    );

    // Сдвиг на 30 минут пересекается с самой записью — это допустимо
    const shifted = await bishkekInstant(db, day, "12:30");
    await asAdmin(() =>
      db.query(`select public.admin_reschedule_booking($1, $2::timestamptz, null)`, [a.booking_id, shifted]),
    );
    expect(await slots()).toContain("10:30");
    expect(await slots()).not.toContain("12:30");
  });

  it("перенос к другому мастеру", async () => {
    const a = await hold("12:00");
    const t = await bishkekInstant(db, day, "12:00");
    await asAdmin(() =>
      db.query(`select public.admin_reschedule_booking($1, $2::timestamptz, $3)`, [a.booking_id, t, master2Id]),
    );
    expect(await slots(day, masterId)).toContain("12:00");
    expect(await slots(day, master2Id)).not.toContain("12:00");
    const outbox = await db.query<{ n: number }>(
      `select count(*)::int as n from public.notification_outbox where event_type = 'booking_rescheduled'`,
    );
    expect(outbox.rows[0].n).toBe(1);
  });

  it("отмена освобождает время и пишет историю", async () => {
    const a = await hold("12:00");
    await asAdmin(() => db.query(`select public.admin_cancel_booking($1, 'По просьбе клиента')`, [a.booking_id]));
    expect(await slots()).toContain("12:00");
    await asAdmin(() =>
      expectDbError(db.query(`select public.admin_cancel_booking($1, null)`, [a.booking_id]), "INVALID_STATE"),
    );
  });
});

describe("права доступа (RLS и EXECUTE)", () => {
  it("аноним видит только активные услуги и не видит приватные таблицы", async () => {
    await db.query(`update public.services set is_active = false where slug = 'cover-up'`);
    await asRole(db, "anon", null, async () => {
      const s = await db.query<{ n: number }>(`select count(*)::int as n from public.services`);
      expect(s.rows[0].n).toBe(9);
      for (const table of ["bookings", "clients", "payments", "payment_settings", "audit_logs", "notification_outbox"]) {
        await expectDbError(db.query(`select * from public.${table}`), "permission denied");
      }
    });
    await db.query(`update public.services set is_active = true where slug = 'cover-up'`);
  });

  it("явные GRANT: аноним читает публичный контент, администратор — все админ-таблицы", async () => {
    const publicTables = [
      "services",
      "masters",
      "master_services",
      "courses",
      "gallery",
      "reviews",
      "site_settings",
      "booking_settings",
    ];
    await asRole(db, "anon", null, async () => {
      for (const table of publicTables) {
        await db.query(`select * from public.${table} limit 1`);
      }
    });
    const adminTables = [
      ...publicTables,
      "profiles",
      "master_working_hours",
      "master_breaks",
      "master_time_off",
      "payment_settings",
      "clients",
      "bookings",
      "booking_history",
      "payments",
      "course_applications",
      "notification_outbox",
      "audit_logs",
    ];
    await asAdmin(async () => {
      for (const table of adminTables) {
        await db.query(`select * from public.${table} limit 1`);
      }
      const s = await db.query(`update public.site_settings set studio_name = studio_name`);
      expect(s.affectedRows).toBe(1);
    });
  });

  it("аноним не может вызвать функции записи напрямую", async () => {
    const t = await bishkekInstant(db, day, "12:00");
    await asRole(db, "anon", null, async () => {
      await expectDbError(
        db.query(`select * from public.create_booking_hold($1, $2, $3::timestamptz, 'A', '+996700000001', null)`, [
          masterId,
          serviceId,
          t,
        ]),
        "permission denied",
      );
      await expectDbError(db.query(`select public.report_payment('x')`), "permission denied");
      await expectDbError(db.query(`select public.admin_dashboard_stats()`), "permission denied");
      // Публичное чтение расписания разрешено
      const r = await db.query(`select * from public.get_available_slots($1, $2, $3::date)`, [
        masterId,
        serviceId,
        day,
      ]);
      expect(r.rows.length).toBe(15);
    });
  });

  it("аноним не может изменять услуги", async () => {
    await asRole(db, "anon", null, async () => {
      // У anon нет даже табличной привилегии UPDATE — отказ до проверки RLS
      await expectDbError(
        db.query(`update public.services set price_kgs = 1 where slug = 'permanent-lips'`),
        "permission denied",
      );
    });
    const p = await db.query<{ price_kgs: number | null }>(
      `select price_kgs from public.services where slug = 'permanent-lips'`,
    );
    expect(p.rows[0].price_kgs).toBeNull();
  });

  it("обычный пользователь не видит записи, не меняет роль и не вызывает админ-функции", async () => {
    await hold("12:00");
    await asRole(db, "authenticated", userId, async () => {
      const r = await db.query<{ n: number }>(`select count(*)::int as n from public.bookings`);
      expect(r.rows[0].n).toBe(0);
      await expectDbError(
        db.query(`update public.profiles set role = 'admin' where id = $1`, [userId]),
        "permission denied",
      );
      await expectDbError(db.query(`select public.admin_dashboard_stats()`), "FORBIDDEN");
      await expectDbError(
        db.query(`update public.services set price_kgs = 1 where slug = 'permanent-lips'`).then((res) => {
          if ((res.affectedRows ?? 0) === 0) throw new Error("permission denied (0 rows)");
        }),
        "permission denied",
      );
    });
  });

  it("администратор видит записи, управляет услугами, но не меняет статусы записей напрямую", async () => {
    await hold("12:00");
    await asAdmin(async () => {
      const r = await db.query<{ n: number }>(`select count(*)::int as n from public.bookings`);
      expect(r.rows[0].n).toBe(1);
      const u = await db.query(`update public.services set price_kgs = 3000 where slug = 'permanent-lips'`);
      expect(u.affectedRows).toBe(1);
      await expectDbError(db.query(`update public.bookings set status = 'confirmed'`), "permission denied");
      const stats = await db.query<{ s: { today_bookings: number } }>(`select public.admin_dashboard_stats() as s`);
      expect(stats.rows[0].s).toHaveProperty("revenue_month");
    });
  });
});

describe("заявки на обучение и очередь уведомлений", () => {
  it("заявка сохраняется и ставит уведомление в очередь", async () => {
    const c = await db.query<{ id: string }>(
      `insert into public.courses (slug, title) values ('basic', 'Базовый курс') returning id`,
    );
    const id = await db.query<{ id: string }>(
      `select public.submit_course_application($1, 'Айгерим', '+996555123456', 'Хочу в группу') as id`,
      [c.rows[0].id],
    );
    expect(id.rows[0].id).toBeTruthy();
    await expectDbError(
      db.query(`select public.submit_course_application($1, 'Айгерим', '+7999', null)`, [c.rows[0].id]),
      "INVALID_PHONE",
    );
    const q = await db.query<{ event_type: string }>(
      `select event_type from public.notification_outbox where event_type = 'course_application'`,
    );
    expect(q.rows).toHaveLength(1);
    await db.query(`delete from public.courses`);
  });

  it("claim/complete: повтор с паузой и перевод в failed после лимита попыток", async () => {
    await db.query(
      `insert into public.notification_outbox (event_type, payload, max_attempts) values ('test', '{}', 2)`,
    );
    const c1 = await db.query<{ id: number }>(`select id from public.claim_notifications(10)`);
    expect(c1.rows).toHaveLength(1);
    // Пока заблокировано — повторно не выдаётся
    expect((await db.query(`select * from public.claim_notifications(10)`)).rows).toHaveLength(0);
    await db.query(`select public.complete_notification($1, false, 'timeout')`, [c1.rows[0].id]);
    let row = await db.query<{ status: string; due: boolean }>(
      `select status, next_attempt_at > now() as due from public.notification_outbox where id = $1`,
      [c1.rows[0].id],
    );
    expect(row.rows[0]).toEqual({ status: "pending", due: true });

    await db.query(`update public.notification_outbox set next_attempt_at = now() where id = $1`, [c1.rows[0].id]);
    await db.query(`select * from public.claim_notifications(10)`);
    await db.query(`select public.complete_notification($1, false, 'timeout')`, [c1.rows[0].id]);
    row = await db.query(`select status, false as due from public.notification_outbox where id = $1`, [
      c1.rows[0].id,
    ]);
    expect(row.rows[0].status).toBe("failed");
  });

  it("rate limit: превышение лимита в окне", async () => {
    const results: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      const r = await db.query<{ ok: boolean }>(`select public.check_rate_limit('t:key', 3, 60) as ok`);
      results.push(r.rows[0].ok);
    }
    expect(results).toEqual([true, true, true, false]);
  });
});
