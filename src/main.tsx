import { WitnessMap, verdict } from "./Witness";
import { card, useFeed } from "./feed";
import {
  CircleCheck,
  RefreshCw,
  Radio,
  CloudOff,
  MapPinned,
} from "lucide-react";
import "./feed.css";
import { useNetwork, useOutbox, markDown, networkError } from "./offline";
import { WifiOff, CloudCheck, Clock3 } from "lucide-react";
import "./connection.css";
declare const __DEMO_BUILD__: number;
import { resubmit } from "./coord";
import Desk from "./Desk";
import {
  Quick,
  PublicCase,
  Photo,
  Card,
  Exports,
  Team,
  examples,
  displayDate,
} from "./Search";
import { Plus, X, List, UsersRound, Search } from "lucide-react";
import { Report, Details } from "./Report";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  MapPin,
  ClipboardList,
  UserRound,
  Phone,
  ChevronLeft,
  Scan,
  SlidersHorizontal,
} from "lucide-react";
import { db, blank, districts, getCases, save, type Case } from "./data";
import { poster } from "./output";
import { MapView } from "./Map";
import "./style.css";
import "./mobile.css";
function App() {
  const [desk, setDesk] = useState(false),
    [page, P] = useState("home"),
    [ky, K] = useState(localStorage.lang === "ky"),
    [rows, R] = useState<Case[]>([]),
    [uid, U] = useState(""),
    [staff, S] = useState(false),
    [msg, M] = useState(""),
    [busy, B] = useState(false),
    [selected, C] = useState<Case>(blank),
    [png, I] = useState(""),
    [district, F] = useState(""),
    [filters, H] = useState(false),
    [showPassword, reveal] = useState(false),
    [radius, setRadius] = useState(1),
    [initial, seed] = useState<Case>(),
    [afterLogin, resume] = useState(""),
    [back, A] = useState("home");
  const t = (ru: string, k: string) => (ky ? k : ru);
  const admin = staff;
  const net = useNetwork();
  const [refreshId, bump] = useState(0);
  const queue = useOutbox(uid, net.online, t, () => bump((n) => n + 1));
  const [syncError, syncFail] = useState(false);
  const disconnected = t("Нет связи с сервером", "Сервер менен байланыш жок");
  useEffect(() => {
    if (net.restored)
      M((old) =>
        old === "Нет связи с сервером" || old === "Сервер менен байланыш жок"
          ? ""
          : old,
      );
  }, [net.restored]);
  useEffect(() => {
    if (!uid || !db || !net.online) return;
    let live = true;
    getCases()
      .then((data) => {
        if (live) {
          R(data);
          syncFail(false);
        }
      })
      .catch((e) => {
        if (live) {
          syncFail(true);
          if (networkError(e)) markDown();
          else M(e.message);
        }
      });
    return () => {
      live = false;
    };
  }, [uid, refreshId, net.online]);
  useEffect(() => {
    const latest = rows.find((r) => r.id === selected.id);
    if (page === "item" && latest && latest !== selected) {
      C(latest);
      I("");
    }
  }, [rows, selected.id, selected, page]);
  const statuses: Record<string, string> = {
    clarify: t("Нужно уточнить", "Тактоо керек"),
    active: t("Активный поиск", "Издөө жүрүүдө"),
    found: t("Найден", "Табылды"),
    rejected: t("Отклонено", "Четке кагылды"),
    new: t("На проверке", "Текшерүүдө"),
    approved: t("Одобрено", "Бекитилди"),
    closed: t("Завершено", "Жабылды"),
  };
  function go(p: string) {
    reveal(false);
    resume("");
    P(p);
    M("");
    I("");
    window.scrollTo(0, 0);
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    B(true);
    M("");
    try {
      await fn();
    } catch (e: any) {
      if (networkError(e)) {
        markDown();
        M(disconnected);
      } else M(e.message || "Ошибка");
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    if (!db) return;
    const { data } = db.auth.onAuthStateChange((_, session) => {
      U(session?.user.id || "");
      reveal(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    let live = true;
    R([]);
    S(false);
    setDesk(false);
    C((prev) => (prev.id.startsWith("demo") ? prev : blank));
    I("");
    seed(undefined);
    if (db && !uid) return;
    const refresh = () =>
      getCases()
        .then((r) => {
          if (live) R(r);
        })
        .catch((e) => {
          if (live) {
            if (networkError(e)) markDown();
            else M(e.message);
          }
        });
    if (!db) refresh();
    const client = db;
    if (client) {
      const channel = client
        .channel("cases")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "polaris_cases" },
          refresh,
        )
        .subscribe();
      return () => {
        live = false;
        void client.removeChannel(channel);
      };
    }
  }, [uid]);
  useEffect(() => {
    if (db && !uid) {
      C(blank);
      I("");
      seed(undefined);
      if (["item", "correct", "form", "quick", "sight"].includes(page))
        go("profile");
    }
  }, [uid]);
  const autoOpened = React.useRef("");
  useEffect(() => {
    autoOpened.current = "";
  }, [uid]);
  useEffect(() => {
    if (!db || !uid || !net.online) return;
    let live = true;
    db.from("polaris_staff")
      .select("id")
      .eq("id", uid)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!live) return;
        if (error) {
          if (networkError(error)) markDown();
          return;
        }
        S(!!data);
        if (data && autoOpened.current !== uid) {
          autoOpened.current = uid;
          setDesk(true);
        }
      });
    return () => {
      live = false;
    };
  }, [uid, net.online]);
  const [publicId, selectPublic] = useState("");
  const feed = useFeed(net.online);
  const all = React.useMemo(() => {
    if (db) return (feed.snapshot?.items || []).map(card);
    const local = rows
      .filter((c) => c.status === "active" || c.status === "found")
      .map((c) =>
        card({
          id: c.id,
          status: c.status === "active" ? "active" : "found",
          district: c.district,
          posted_at: c.created_at || new Date().toISOString(),
          last_date: c.date,
          last_time: c.details?.time || "",
          poster: c.poster_text || c.name,
          cover: c.photo || c.details?.full || c.details?.extra || null,
        }),
      );
    return [
      ...local,
      ...examples(t).map((c) => ({
        ...c,
        status: c.status === "approved" ? "active" : "found",
      })),
    ];
  }, [feed.snapshot?.items, db ? null : rows, ky]);
  const samples = React.useMemo(
    () => all.filter((c) => c.status === "active"),
    [all],
  );
  const finished = all.filter(
    (c) => c.status === "found" && (!district || district === c.district),
  );
  const current = samples.find((c) => c.id === publicId);
  const stale = !!db && (!net.online || feed.failed);
  const ready = !db || !!feed.snapshot;
  function openPublic(c: Case) {
    selectPublic(c.id);
    A(page);
    go("public");
  }
  useEffect(() => {
    if (!["public", "poster", "sight"].includes(page)) return;
    if (!current && ready) {
      go(back === "map" ? "map" : "home");
      M(t("Ориентировка больше не активна.", "Издөө аяктады же жарыя алынды."));
    } else if (page === "poster" && stale) go("public");
  }, [current, ready, page, stale]);
  const kind = selected.details?.kind;
  function requireLogin(p: string) {
    if (db && !uid) {
      go("profile");
      resume(p);
    } else go(p);
  }
  const correcting =
    page === "correct" &&
    initial?.owner === uid &&
    initial?.status === "clarify"
      ? initial
      : undefined;
  const quickCorrection =
    correcting?.details?.kind === "quick" ? correcting : undefined;
  async function send(c: Case) {
    if (db) {
      if (page === "correct" && !correcting)
        throw Error("Откройте заявку заново");
      await queue.enqueue(
        c,
        correcting ? (correcting.revision ?? 0) : undefined,
      );
      seed(undefined);
      go("cases");
      return;
    }
    if (page === "correct") {
      if (!correcting) throw Error("Откройте заявку заново");
      const updated = await resubmit(correcting, c);
      R((prev) =>
        prev.map((row) =>
          row.id === updated.id && (row.revision ?? 0) < updated.revision
            ? updated
            : row,
        ),
      );
      seed(undefined);
      go("cases");
      M(
        t("Уточнения отправлены на проверку", "Тактоолор текшерүүгө жөнөтүлдү"),
      );
      return;
    }
    await save(c);
    R((prev) => [
      prev.find((row) => row.id === c.id) ?? c,
      ...prev.filter((row) => row.id !== c.id),
    ]);
    go("cases");
    M(t("Отправлено на проверку · Демо", "Текшерүүгө жөнөтүлдү · Демо"));
  }
  function title(c: Case) {
    return (
      (c.details?.kind === "quick"
        ? t("Быстрая заявка · ", "Тез арыз · ")
        : c.details?.kind === "sighting"
          ? t("Свидетельство · ", "Күбөнүн маалыматы · ")
          : c.details?.parent
            ? t("Дополнение · ", "Кошумча · ")
            : "") + c.name
    );
  }
  const active = samples.filter((r) => !district || district === r.district);
  function open(c: Case) {
    A(page);
    C(c);
    go("item");
  }
  const home = page === "home",
    map = page === "map";
  if (desk && staff && (!db || uid))
    return (
      <Desk
        key={uid}
        cases={rows}
        uid={uid}
        offline={!net.online}
        retry={net.retry}
        restored={net.restored}
        problem={networkError({ message: msg }) ? disconnected : msg}
        exit={() => {
          setDesk(false);
          feed.refresh();
          go("profile");
        }}
        reload={async () => {
          const fresh = await getCases();
          R(fresh);
          M("");
        }}
      />
    );
  return (
    <div className={"app" + (png ? " printable" : "")} lang={ky ? "ky" : "ru"}>
      <header>
        <div className="bar">
          <b>
            <Scan size={27} /> POLARIS KG
          </b>
          <button
            className="emergency"
            aria-label={t("Экстренная помощь 112", "Шашылыш жардам 112")}
            onClick={() => go("sos")}
          >
            <Phone size={16} />
            112
          </button>
          <button
            onClick={() => {
              localStorage.lang = ky ? "ru" : "ky";
              K(!ky);
            }}
          >
            {ky ? "KY / ru" : "RU / ky"}
          </button>
        </div>
      </header>
      <main>
        {!net.online ? (
          <section role="status" className="connection">
            <strong>
              <WifiOff size={20} />
              {navigator.onLine
                ? disconnected
                : t("Нет подключения к интернету", "Интернет байланышы жок")}
            </strong>
            <p>
              {uid || !db
                ? t(
                    "Черновики сохраняются на устройстве. Данные могут устареть.",
                    "Долбоорлор түзмөктө сакталат. Маалымат эскириши мүмкүн.",
                  )
                : t(
                    "Для входа нужна сеть. Доступны демо-ориентировки и раздел 112.",
                    "Кирүү үчүн интернет керек. Демо маалымат жана 112 жеткиликтүү.",
                  )}
            </p>
            <button disabled={net.checking} onClick={net.retry}>
              {net.checking
                ? t("Проверяем…", "Текшерүү…")
                : t("Повторить подключение", "Кайра туташуу")}
            </button>
          </section>
        ) : (
          net.restored && (
            <section role="status" className="connection good">
              <strong>
                <CloudCheck />
                {t("Связь восстановлена", "Байланыш калыбына келди")}
              </strong>
            </section>
          )
        )}
        {uid && queue.items.length > 0 && page !== "cases" && (
          <button className="link" onClick={() => go("cases")}>
            <Clock3 size={18} />
            {t("В очереди", "Кезекте")} · {queue.items.length}
          </button>
        )}
        {uid && queue.notice && page === "cases" && (
          <p role="status" className="hint">
            {queue.notice}
          </p>
        )}
        {staff && (
          <button
            className="cta second"
            onClick={() => {
              M("");
              setDesk(true);
            }}
          >
            {t("Панель координатора", "Координатордун панели")}
          </button>
        )}
        {msg && <p role="alert">{msg}</p>}
        {["item", "sos", "public", "quick", "sight", "poster"].includes(
          page,
        ) && (
          <button
            className="link back"
            onClick={() =>
              go(
                page === "public" || page === "item"
                  ? back
                  : page === "sight" || page === "poster"
                    ? "public"
                    : "home",
              )
            }
          >
            <ChevronLeft size={18} />
            {t("Назад", "Артка")}
          </button>
        )}
        {(home || map) && (
          <>
            <button className="cta lead" onClick={() => requireLogin("quick")}>
              <Plus />
              {t("Сообщить о пропаже", "Арыз берүү")}
            </button>
            <div className="switch">
              {["home", "map"].map((p, i) => (
                <button
                  key={p}
                  aria-pressed={page === p}
                  aria-current={
                    p === page || (p === "home" && map) ? "page" : undefined
                  }
                  onClick={() => go(p)}
                >
                  {i ? <MapPin size={19} /> : <List size={20} />}
                  {i ? t("Карта", "Карта") : t("Лента", "Тизме")}
                </button>
              ))}
            </div>
            {db && (
              <section className={"feedSync" + (stale ? " stale" : "")}>
                <div role="status">
                  {stale ? <CloudOff size={17} /> : <Radio size={17} />}
                  <span>
                    {stale
                      ? t("Нет свежих данных", "Жаңы маалымат жок")
                      : !ready
                        ? t("Загрузка…", "Жүктөлүүдө…")
                        : t("Обновлено", "Жаңыртылды")}
                    {feed.snapshot &&
                      " · " +
                        new Date(feed.snapshot.time).toLocaleString(
                          ky ? "ky-KG" : "ru-RU",
                          {
                            day: "2-digit",
                            month: "2-digit",
                            hour: "2-digit",
                            minute: "2-digit",
                          },
                        )}
                  </span>
                </div>
                <button
                  aria-label={t("Обновить ленту", "Тизмени жаңыртуу")}
                  onClick={() => (net.online ? feed.refresh() : net.retry())}
                >
                  <RefreshCw size={19} />
                </button>
              </section>
            )}
            {db && feed.failed && net.online && (
              <p className="hint">
                {t(
                  "Не удалось получить ленту. Проверьте подключение и установку feed.sql.",
                  "Тизме жүктөлгөн жок. Байланышты жана feed.sql файлын текшериңиз.",
                )}
              </p>
            )}
            {db && !feed.stored && (
              <small>
                {t("Офлайн-копия недоступна.", "Офлайн көчүрмө жеткиликсиз.")}
              </small>
            )}
            {db && stale && ready && (
              <p className="hint">
                {t(
                  "Сохранённая копия. Статусы могли измениться. Распространение отключено.",
                  "Сакталган көчүрмө. Абал өзгөрүшү мүмкүн. Бөлүшүү өчүрүлдү.",
                )}
              </p>
            )}
            <div className="bar feedHeading">
              <h2>
                {t("Сейчас ищут", "Издөөдө")} · {ready ? active.length : "—"}
              </h2>
              <button
                aria-label={
                  district
                    ? t("Сбросить район", "Районду тазалоо")
                    : t("Фильтр", "Чыпка")
                }
                onClick={() => {
                  if (district) F("");
                  H(!filters);
                }}
              >
                {district ? <X /> : <SlidersHorizontal />}
              </button>
            </div>
            {(map || district || filters) && (
              <select
                aria-label={t("Район", "Район")}
                value={district}
                onChange={(e) => F(e.target.value)}
              >
                <option value="">{t("Все районы", "Бардык райондор")}</option>
                {districts.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            )}
            {map && ready && (
              <>
                {district && active.length > 0 ? (
                  <label>
                    {t("Радиус от центра района", "Райондун борборунан радиус")}{" "}
                    · {radius} км
                    <input
                      type="range"
                      min="0.5"
                      max="3"
                      step="0.5"
                      value={radius}
                      onChange={(e) => setRadius(+e.target.value)}
                    />
                  </label>
                ) : (
                  <small>
                    {t(
                      "Выбери район с активным поиском для настройки радиуса.",
                      "Радиус үчүн издөө жүрүп жаткан районду тандаңыз.",
                    )}
                  </small>
                )}
                {!net.online && (
                  <p className="hint">
                    {t(
                      "Без сети видны границы районов. Улицы могут не загрузиться.",
                      "Райондордун чектери көрүнөт. Көчөлөр жүктөлбөшү мүмкүн.",
                    )}
                  </p>
                )}
                <MapView
                  key={String(net.online)}
                  offline={!net.online}
                  rows={samples}
                  ky={ky}
                  district={district}
                  choose={F}
                  radius={active.length ? radius : undefined}
                />
              </>
            )}
            {!db && (
              <small className="localhint">
                {t("Локальная демонстрация", "Жергиликтүү демо")} ·{" "}
                {new Date(__DEMO_BUILD__).toLocaleDateString()}
              </small>
            )}
            <div className="stack">
              {active.map((c) => (
                <Card key={c.id} c={c} t={t} open={openPublic} />
              ))}
              {!active.length && (
                <section className="feedEmpty">
                  <MapPinned size={28} />
                  <b>
                    {!ready
                      ? stale
                        ? t("Лента недоступна", "Тизме жеткиликсиз")
                        : t("Загружаем ориентировки…", "Маалымат жүктөлүүдө…")
                      : district
                        ? t(
                            "В этом районе нет активных поисков",
                            "Бул райондо издөө жок",
                          )
                        : t("Активных поисков пока нет", "Азырынча издөө жок")}
                  </b>
                  {ready && district ? (
                    <button onClick={() => F("")}>
                      {t("Все районы", "Бардык райондор")}
                    </button>
                  ) : !ready && stale ? (
                    <small>
                      {t(
                        "Для первой загрузки нужна связь.",
                        "Биринчи жүктөө үчүн интернет керек.",
                      )}
                    </small>
                  ) : null}
                </section>
              )}
              {!map && finished.length > 0 && (
                <>
                  <h3>
                    {t("Завершённые поиски", "Аяктаган издөөлөр")} ·{" "}
                    {finished.length}
                  </h3>
                  {finished.map((c) => (
                    <article className="feedFound" key={c.id}>
                      <CircleCheck size={24} />
                      <div>
                        <b>{t("Человек найден", "Адам табылды")}</b>
                        <small>
                          {c.district} ·{" "}
                          {c.created_at
                            ? new Date(c.created_at).toLocaleDateString(
                                ky ? "ky-KG" : "ru-RU",
                                { timeZone: "Asia/Bishkek" },
                              )
                            : c.date}{" "}
                          · №{c.id.slice(0, 8)}
                        </small>
                      </div>
                    </article>
                  ))}
                </>
              )}
            </div>
            <p>
              {t(
                "Учебный режим · Только вымышленные данные",
                "Сыноо режими · Ойдон чыгарылган маалыматтар гана",
              )}
            </p>
          </>
        )}
        {page === "public" && current && (
          <PublicCase
            c={current}
            stale={stale}
            t={t}
            sight={() => requireLogin("sight")}
            share={() =>
              run(async () => {
                const image = await poster(current);
                go("poster");
                I(image);
              })
            }
          />
        )}
        {page === "poster" && current && !stale && png && (
          <Exports png={png} t={t} />
        )}
        {page === "team" && <Team t={t} />}
        {quickCorrection && (
          <button className="link" onClick={() => go("item")}>
            {t("Назад", "Артка")}
          </button>
        )}
        {(page === "quick" ||
          (page === "sight" && current) ||
          quickCorrection) &&
          (!db || uid) && (
            <Quick
              key={page + uid + (page === "sight" ? publicId : "")}
              offline={!net.online}
              correction={quickCorrection}
              uid={uid}
              t={t}
              target={page === "sight" ? current : undefined}
              send={send}
              full={(draft) => {
                seed(draft);
                go("form");
              }}
            />
          )}
        {page === "sos" && (
          <>
            <h2>{t("Экстренная помощь", "Шашылыш жардам")}</h2>
            <p>
              {t(
                "Откроется набор номера. Вызов подтвердите на телефоне. Для проверки приложения не звоните.",
                "Номер терүү ачылат. Сыноо үчүн чалбаңыз.",
              )}
            </p>
            <p>
              {t(
                "Без интернета можно записать время, место, одежду и приметы. Проверьте статус заявки в разделе «Заявки» после восстановления связи. Очередь не вызывает экстренные службы.",
                "Убакытты, жерди, кийимин жана белгилерин жазып коюңуз. Байланыш келгенде «Арыздар» бөлүмүн текшериңиз. Кезек шашылыш кызматтарды чакырбайт.",
              )}
            </p>
            <a className="cta" href="tel:112">
              <Phone />
              112
            </a>
          </>
        )}
        {(page === "form" || (correcting && !quickCorrection)) &&
          (!db || uid) && (
            <Report
              key={uid}
              uid={uid}
              t={t}
              exit={(saved) => {
                go(correcting ? "item" : "home");
                if (saved)
                  M(
                    t(
                      "Черновик сохранён. Чтобы продолжить, откройте подробную анкету или исходную быструю заявку в разделе «Заявки».",
                      "Долбоор сакталды. Улантуу үчүн «Арыздар» бөлүмүнө кириңиз.",
                    ),
                  );
              }}
              initial={initial}
              correction={!!correcting}
              send={send}
            />
          )}
        {page === "cases" && (
          <>
            <h2>
              {admin
                ? t("Все заявки", "Бардык арыздар")
                : t("Мои заявки", "Менин арыздарым")}
            </h2>
            {db && !uid && (
              <button className="link" onClick={() => go("profile")}>
                {t(
                  "Войдите, чтобы увидеть свои заявки",
                  "Арыздарыңызды көрүү үчүн кириңиз",
                )}
              </button>
            )}
            <button
              className="cta second"
              onClick={() => {
                seed(undefined);
                requireLogin("form");
              }}
            >
              {t("Подробная анкета", "Толук арыз")}
            </button>
            {queue.items.length > 0 && (
              <section className="outbox" aria-live="polite">
                <strong>
                  <Clock3 size={20} />
                  {t("В очереди", "Кезекте")} · {queue.items.length}
                </strong>
                <p>
                  {t(
                    "Получение не подтверждено. При появлении сети приложение повторит отправку, пока оно открыто и вы в этом аккаунте.",
                    "Кабыл алуу ырастала элек. Интернет болгондо ушул аккаунтта тиркеме ачык болсо, кайра жөнөтүлөт.",
                  )}
                </p>
                {queue.items.map((job) => (
                  <article key={job.id}>
                    <b>{title(job.data)}</b>
                    <p>
                      №{job.id.slice(0, 8)} ·{" "}
                      {new Date(job.created).toLocaleString(
                        ky ? "ky-KG" : "ru-RU",
                        { dateStyle: "short", timeStyle: "short" },
                      )}
                    </p>
                    {job.ended && (
                      <p className="problem">
                        {t(
                          "Поиск завершён или снят с публикации. Сообщение не принято.",
                          "Издөө аяктады же жарыя алынды. Билдирүү кабыл алынган жок.",
                        )}
                      </p>
                    )}
                    {job.blocked && !job.ended && (
                      <p className="problem">
                        {t(
                          "Автоотправка остановлена. Проверьте статус и данные заявки перед повтором.",
                          "Автоматтык жөнөтүү токтоду. Арызды текшериңиз.",
                        )}
                      </p>
                    )}
                    <button
                      disabled={queue.sending}
                      onClick={() => queue.cancel(job)}
                    >
                      {t("Убрать из очереди", "Кезектен алып салуу")}
                    </button>
                  </article>
                ))}
                <button
                  disabled={!net.online || queue.sending}
                  onClick={() => queue.flush(true)}
                >
                  {queue.sending
                    ? t("Проверяем…", "Текшерүү…")
                    : t("Повторить отправку", "Кайра жөнөтүү")}
                </button>
              </section>
            )}
            {db && uid && (!net.online || syncError) && (
              <p>{t("Список не обновлён", "Тизме жаңырган жок")}</p>
            )}
            {!rows.length &&
              !queue.items.length &&
              net.online &&
              !syncError &&
              (!db || uid) && <p>{t("Пока нет заявок", "Арыздар жок")}</p>}
            {rows
              .filter(
                (c) =>
                  !queue.items.some(
                    (j) => j.id === c.id && j.revision === undefined,
                  ),
              )
              .map((c) => (
                <button key={c.id} className="row" onClick={() => open(c)}>
                  {title(c)}{" "}
                  <em>
                    {c.details?.kind === "sighting"
                      ? verdict(c, t)
                      : statuses[c.status]}
                  </em>
                </button>
              ))}
            <button
              className="link"
              onClick={() =>
                db
                  ? net.online
                    ? bump((n) => n + 1)
                    : void net.retry()
                  : run(async () => R(await getCases()))
              }
            >
              {t("Обновить", "Жаңылоо")}
            </button>
          </>
        )}
        {page === "item" && (
          <>
            {selected.photo && <Photo c={selected} t={t} />}
            <h2>
              {title(selected)} {selected.age && " · ≈ " + selected.age}
            </h2>
            <p>
              {[
                displayDate(selected.date),
                selected.details?.time,
                selected.district,
                selected.place,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {kind === "sighting" && (
              <>
                <p>
                  {t("Ориентировка", "Издөө барагы")} №
                  {selected.details?.subject?.slice(0, 8)}
                </p>
                {selected.details?.direction && (
                  <p>
                    {t("Направление", "Багыт")} · {selected.details.direction}
                  </p>
                )}
                <WitnessMap
                  offline={!net.online}
                  t={t}
                  details={selected.details}
                />
              </>
            )}
            <p>{selected.description}</p>
            {kind && (
              <p>
                {t("Контакт", "Байланыш")} · {selected.contact}
              </p>
            )}
            {selected.status === "clarify" &&
              !queue.items.some((j) => j.id === selected.id) &&
              selected.owner === uid &&
              kind !== "sighting" && (
                <>
                  <p className="hint">
                    {t("Ответ координатора", "Координатордун жообу")} ·{" "}
                    {selected.feedback}
                  </p>
                  <button
                    className="cta"
                    onClick={() => {
                      seed(selected);
                      go("correct");
                    }}
                  >
                    {t("Дополнить заявку", "Арызды толуктоо")}
                  </button>
                </>
              )}
            {kind === "quick" &&
              selected.status === "new" &&
              selected.owner === uid &&
              !rows.some((c) => c.details?.parent === selected.id) && (
                <button
                  className="cta"
                  onClick={() => {
                    seed(selected);
                    go("form");
                  }}
                >
                  {t("Дополнить анкету", "Арызды толуктоо")}
                </button>
              )}
            {rows
              .filter(
                (c) =>
                  c.id === selected.details?.parent ||
                  c.details?.parent === selected.id,
              )
              .map((c) => (
                <button
                  key={c.id}
                  className="link"
                  onClick={() => {
                    C(c);
                    I("");
                    window.scrollTo(0, 0);
                  }}
                >
                  {t("Связано", "Байланыштуу")} · {title(c)}
                </button>
              ))}
            {selected.details && !kind && (
              <>
                <h3>
                  {t("Подробности анкеты", "Арыз бергендеги маалыматтар")}
                </h3>
                <Details
                  a={{ ...selected.details, photo: selected.photo }}
                  t={t}
                />
              </>
            )}
            <p>
              {kind === "sighting"
                ? verdict(selected, t)
                : statuses[selected.status]}
            </p>
            {selected.feedback &&
              !(selected.status === "clarify" && selected.owner === uid) && (
                <div className="hint">
                  {t("Ответ координатора", "Координатордун жообу")} ·{" "}
                  {selected.feedback}
                </div>
              )}
          </>
        )}
        {page === "profile" && (
          <>
            <h2>{t("Профиль", "Профиль")}</h2>
            <p>
              {db
                ? "Supabase"
                : t(
                    "Локальное демо · без синхронизации",
                    "Жергиликтүү демо · синхрондоштуруу жок",
                  )}
            </p>
            {!db ? (
              <button
                className="cta"
                onClick={() => {
                  S(!staff);
                  setDesk(!staff);
                  go("cases");
                }}
              >
                {staff
                  ? t("Вернуться к роли заявителя", "Арыз ээсине кайтуу")
                  : t("Стать координатором · демо", "Координатор болуу · демо")}
              </button>
            ) : uid ? (
              <>
                <p>
                  {staff
                    ? t("Координатор", "Координатор")
                    : t("Заявитель", "Арыз ээси")}
                </p>
                <small className="localhint">
                  {t(
                    "На этом устройстве остаются черновики и очередь. После выхода отправка продолжится при следующем входе в этот аккаунт.",
                    "Долбоорлор жана кезек бул түзмөктө калат. Кайра киргенде жөнөтүү уланат.",
                  )}
                </small>
                <button
                  className="cta"
                  onClick={() =>
                    run(async () => {
                      const { error } = await db!.auth.signOut();
                      if (error) throw error;
                      C(blank);
                      go("home");
                    })
                  }
                >
                  {t("Выйти", "Чыгуу")}
                </button>
              </>
            ) : (
              <>
                <p>
                  {t(
                    "Для заявки войдите в тестовый аккаунт",
                    "Арыз берүү үчүн кириңиз",
                  )}
                </p>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    const fields = new FormData(event.currentTarget);
                    const email = String(fields.get("email") || "").trim();
                    const password = String(fields.get("password") || "");
                    run(async () => {
                      const { error } = await db!.auth.signInWithPassword({
                        email,
                        password,
                      });
                      if (error) {
                        reveal(false);
                        if (error.code === "invalid_credentials")
                          throw Error(
                            t(
                              "Проверьте почту и пароль. Если браузер заполнил их сам, проверьте выбранный аккаунт.",
                              "Почтаны жана сырсөздү текшериңиз.",
                            ),
                          );
                        throw error;
                      }
                      go(afterLogin || "home");
                    });
                  }}
                >
                  <label>
                    Email
                    <input
                      type="email"
                      name="email"
                      placeholder="Email"
                      autoComplete="username"
                      required
                      autoCapitalize="none"
                      spellCheck={false}
                    />
                  </label>
                  <label>
                    {t("Пароль", "Сырсөз")}
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      autoComplete="current-password"
                      required
                      autoCapitalize="none"
                      spellCheck={false}
                    />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={showPassword}
                      onChange={(e) => reveal(e.target.checked)}
                    />{" "}
                    {t("Показать пароль", "Сырсөздү көрсөтүү")}
                  </label>
                  <button
                    type="submit"
                    disabled={busy || !net.online}
                    className="cta"
                  >
                    {busy ? "…" : t("Войти", "Кирүү")}
                  </button>
                </form>
              </>
            )}
          </>
        )}
      </main>
      {!(page === "public" && current?.status === "active") && (
        <nav>
          {[Search, ClipboardList, UsersRound, UserRound].map((Icon, i) => {
            const p = ["home", "cases", "team", "profile"][i];
            return (
              <button
                key={p}
                className={p === page || (p === "home" && map) ? "active" : ""}
                aria-current={
                  p === page || (p === "home" && map) ? "page" : undefined
                }
                onClick={() => go(p)}
              >
                <Icon size={22} />
                {
                  (ky
                    ? ["Издөө", "Арыздар", "Ыктыярчы", "Профиль"]
                    : ["Поиск", "Заявки", "Волонтёры", "Профиль"])[i]
                }
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
if (
  import.meta.env.PROD &&
  "serviceWorker" in navigator &&
  location.protocol !== "file:" &&
  !(window as any).Capacitor?.isNativePlatform?.()
) {
  navigator.serviceWorker
    .register("/sw.js")
    .catch(() => console.warn("Offline cache unavailable"));
}
createRoot(document.getElementById("root")!).render(<App />);
