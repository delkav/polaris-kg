import {
  WitnessMap,
  WitnessFields,
  WitnessPrivacy,
  bishkekNow,
} from "./Witness";
import { scope } from "./offline";
import React, { useState, useRef } from "react";
import {
  Clock3,
  MapPin,
  Expand,
  X,
  Eye,
  Share2,
  Camera,
  ArrowRight,
  LocateFixed,
} from "lucide-react";
import { blank, resize, districts, type Case } from "./data";
import type { Translate } from "./questions";
import { download } from "./output";
export function examples(t: Translate): Case[] {
  return [
    {
      ...blank,
      id: "demo0",
      name: t("Айдана К.", "Айдана К."),
      age: "29",
      status: "approved",
      district: districts[0],
      date: t("Сегодня", "Бүгүн"),
      place: t("Парк Победы", "Жеңиш паркы"),
      description: t(
        "Серая куртка, синие джинсы. Светлый рюкзак.",
        "Боз күрмө, көк жынсы. Ачык түстөгү рюкзак.",
      ),
      details: {
        height: "168",
        build: t("Худощавое", "Арык"),
        time: "14:20",
        before: t("13:40 · Вышла из дома", "13:40 · Үйдөн чыккан"),
      },
    },
    {
      ...blank,
      id: "demo1",
      name: "Бакыт А.",
      age: "64",
      status: "approved",
      district: districts[1],
      date: t("Вчера", "Кечээ"),
      place: t("Ошский рынок", "Ош базары"),
      description: t(
        "Тёмная куртка, кепка. Очки в чёрной оправе.",
        "Кара күрмө, кепка. Кара алкактуу көз айнек.",
      ),
      details: {
        height: "177",
        build: t("Среднее", "Орточо"),
        time: "18:45",
        before: t("18:10 · Сел в автобус", "18:10 · Автобуска түшкөн"),
      },
    },
    {
      ...blank,
      id: "demo2",
      name: "Эмиль Т.",
      age: "16",
      status: "closed",
      district: districts[3],
      date: t("Сегодня", "Бүгүн"),
      place: t("Площадь Ала-Тоо", "Ала-Тоо аянты"),
      details: { time: "09:15" },
    },
  ];
}
export function displayDate(s: string) {
  return s?.replace(/^(\d{4})-(\d\d)-(\d\d)$/, "$3.$2.$1");
}
type Props = { c: Case; t: Translate };
function Portrait({ c, t }: Props) {
  return (
    <div className={"portrait " + (c.id === "demo1" ? "sand" : "")}>
      {c.photo?.startsWith("data:image/") ? (
        <img alt={c.name} src={c.photo} />
      ) : (
        <>
          <svg
            viewBox="0 0 160 190"
            preserveAspectRatio="xMidYMax meet"
            aria-hidden="true"
          >
            <g fill={c.id === "demo1" ? "#a18873" : "#7b93ac"}>
              <path d="M-5 200Q-4 147 42 137L64 125V106H96V125L118 137Q164 147 165 200Z" />
              <ellipse cx="80" cy="80" rx="38" ry="47" />
              {c.id === "demo0" && (
                <path d="M40 74Q33 102 42 126L57 122L62 110L98 110L103 122L118 126Q127 102 120 74C120 12 40 12 40 74" />
              )}
            </g>
          </svg>
          <span>
            {c.id.startsWith("demo") ? "Демо" : t("Нет фото", "Сүрөт жок")}
          </span>
        </>
      )}
    </div>
  );
}
function Tag({ c, t }: Props) {
  return (
    <span
      className={
        "tag " +
        (c.status === "closed" ? "green" : c.id === "demo0" ? "" : "normal")
      }
    >
      {c.status === "closed"
        ? t("Найден", "Табылды")
        : c.id === "demo0"
          ? t("Пропала сегодня", "Бүгүн жоголду")
          : t("Поиск продолжается", "Издөө жүрүүдө")}
    </span>
  );
}
export function Card({ c, t, open }: Props & { open: (c: Case) => void }) {
  return (
    <button className="feedCard" onClick={() => open(c)}>
      <Portrait c={c} t={t} />
      <div className="copy">
        <Tag c={c} t={t} />
        <h2>
          {c.name}
          {c.age && ", " + c.age}
        </h2>
        <div className="line">
          <Clock3 size={16} />
          {[displayDate(c.date), c.details?.time].filter(Boolean).join(" · ")}
        </div>
        <div className="line">
          <MapPin size={16} />
          <div>
            {c.place && (
              <>
                {c.place}
                <br />
              </>
            )}
            {c.district} {t("район", "району")}
          </div>
        </div>
      </div>
    </button>
  );
}
export function Photo({ c, t }: Props) {
  const modal = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        className="big"
        aria-label={t("Увеличить фото", "Сүрөттү чоңойтуу")}
        onClick={() => modal.current?.showModal()}
      >
        <Portrait c={c} t={t} />
        <span className="zoom">
          <Expand size={20} />
        </span>
      </button>
      <dialog ref={modal} aria-label={c.name}>
        <Portrait c={c} t={t} />
        <button
          aria-label={t("Закрыть", "Жабуу")}
          onClick={() => modal.current?.close()}
        >
          <X />
        </button>
      </dialog>
    </>
  );
}
export function PublicCase({
  c,
  t,
  sight,
  stale,
  share,
}: Props & { stale?: boolean; sight: () => void; share: () => void }) {
  return (
    <div className="publicCase">
      <Photo c={c} t={t} />
      <div className="stack">
        <Tag c={c} t={t} />
        <h2>
          {c.name}
          {c.age && ", " + c.age}
        </h2>
        {stale && (
          <p className="hint">
            {t(
              "Офлайн-копия. Статус может измениться.",
              "Офлайн көчүрмө. Абал өзгөрүшү мүмкүн.",
            )}
          </p>
        )}
        {c.poster_text ? (
          <div className="approvedCopy">
            <small>
              {t("Учебная ориентировка", "Окуу маалыматы")} · №
              {c.id.slice(0, 8)}
            </small>
            <p>{c.description}</p>
            <small>
              {c.district} · {displayDate(c.date)} {c.details?.time}
            </small>
          </div>
        ) : (
          <div>
            <b>
              {c.place} · {c.date}, {c.details?.time}
            </b>
            <small>{c.district} · Бишкек</small>
          </div>
        )}
        {c.status !== "closed" && (
          <>
            {!c.poster_text && (
              <>
                {" "}
                <div className="facts">
                  <div>
                    <small>{t("Рост", "Бою")}</small>
                    <b>{c.details?.height} см</b>
                  </div>
                  <div>
                    <small>{t("Телосложение", "Дене түзүлүшү")}</small>
                    <b>{c.details?.build}</b>
                  </div>
                </div>
                <div>
                  <small>
                    {t("Одежда и приметы", "Кийими жана белгилери")}
                  </small>
                  <b>{c.description}</b>
                </div>
                <div>
                  <h3>{t("Последние сведения", "Акыркы маалымат")}</h3>
                  <div className="time">
                    {c.details?.time} · {c.place}
                  </div>
                  <div className="time">{c.details?.before}</div>
                </div>
              </>
            )}
            <div className="foot">
              <button className="cta" onClick={sight}>
                <Eye size={20} />
                {t("Я видел(а) этого человека", "Бул адамды көрдүм")}
              </button>
              <button className="cta second" disabled={stale} onClick={share}>
                <Share2 size={19} />
                {t("Поделиться ориентировкой", "Издөө барагын бөлүшүү")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
export function Quick({
  offline,
  correction,
  t,
  target,
  send,
  full,
  uid,
}: {
  t: Translate;
  target?: Case;
  offline: boolean;
  correction?: Case;
  uid: string;
  send: (c: Case) => Promise<void>;
  full: (draft: Case) => void;
}) {
  const draftKey = [
    "polaris:short",
    scope,
    uid || "demo",
    target?.id || "quick",
    correction?.id,
    correction?.revision,
  ].join(":");
  const [original] = useState<Case>(
    () => correction ?? { ...blank, district: "" },
  );
  const [a, set] = useState<Case>(() => {
      try {
        return JSON.parse(localStorage.getItem(draftKey) || "null") || original;
      } catch {
        return original;
      }
    }),
    [review, show] = useState(false),
    [busy, B] = useState(false),
    [error, E] = useState("");
  const [draftStatus, record] = useState("");
  React.useEffect(() => {
    if (a === original) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify(a));
      record(t("Черновик сохранён на устройстве", "Долбоор түзмөктө сакталды"));
    } catch {
      record(
        t(
          "Черновик не сохранён. Проверьте свободное место.",
          "Долбоор сакталган жок. Бош орунду текшериңиз.",
        ),
      );
    }
  }, [a, draftKey]);
  function edit(k: keyof Case, v: string) {
    set((prev) => ({ ...prev, [k]: v }));
  }
  function move(v: boolean) {
    show(v);
    E("");
    window.scrollTo(0, 0);
  }
  const sight = !!target;
  function field(
    k: "name" | "place" | "contact" | "date",
    title: string,
    hint: string,
    type = "text",
  ) {
    return (
      <label>
        {title}
        <input
          required
          type={type}
          maxLength={sight && k === "place" ? 160 : 70}
          pattern={type === "tel" ? "[+]?[0-9](?:[ ]?[0-9]){8,14}" : ".*\\S.*"}
          value={a[k]}
          onChange={(e) => edit(k, e.target.value)}
          placeholder={hint}
          min={
            type === "datetime-local" && target && /^\d{4}-/.test(target.date)
              ? target.date + "T00:00"
              : undefined
          }
          max={type === "datetime-local" ? bishkekNow() : undefined}
        />
      </label>
    );
  }
  return (
    <form
      className="quick"
      key={String(review)}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        if (
          sight &&
          (!a.date ||
            a.date > bishkekNow() ||
            (/^\d{4}-/.test(target.date) && a.date.slice(0, 10) < target.date))
        ) {
          E(
            t(
              "Проверьте дату и время встречи (Бишкек).",
              "Көргөн күндү жана убакытты текшериңиз (Бишкек).",
            ),
          );
          return;
        }
        if (!review) {
          move(true);
          return;
        }
        B(true);
        E("");
        try {
          await send({
            ...a,
            id: correction?.id ?? crypto.randomUUID(),
            owner: uid,
            name: target?.name || a.name.trim(),
            place: a.place.trim(),
            date: a.date.split("T")[0],
            district: a.district || "",
            details: {
              ...(sight
                ? {
                    direction: a.details?.direction?.trim() || "",
                    lat: a.details?.lat || "",
                    lng: a.details?.lng || "",
                  }
                : {}),
              kind: sight ? "sighting" : "quick",
              subject: target?.id || "",
              time: a.date.split("T")[1] || "",
              consent: "yes",
              police: sight ? "" : "yes",
            },
          });
          try {
            localStorage.removeItem(draftKey);
          } catch {}
        } catch (ex: any) {
          E(ex.message);
        } finally {
          B(false);
        }
      }}
    >
      <fieldset disabled={busy}>
        {!review && !draftStatus && (
          <small className="localhint">
            {t(
              "Черновик автоматически сохраняется в этом браузере.",
              "Долбоор ушул браузерде автоматтык сакталат.",
            )}
          </small>
        )}
        {draftStatus && (
          <small className="localhint">
            {draftStatus} ·{" "}
            <button
              type="button"
              onClick={() => {
                if (confirm(t("Удалить черновик?", "Долбоорду өчүрөсүзбү?"))) {
                  localStorage.removeItem(draftKey);
                  set(original);
                  record("");
                  move(false);
                }
              }}
            >
              {t("Удалить черновик", "Долбоорду өчүрүү")}
            </button>
          </small>
        )}
        {correction && <p className="hint">{correction.feedback}</p>}
        <div className="progress">
          <i />
          <i className={review ? "done" : ""} />
        </div>
        <p className="sub">
          {t("ШАГ", "КАДАМ")} {review ? 2 : 1} / 2 ·{" "}
          {sight ? t("ВСТРЕЧА", "КӨРДҮМ") : t("БЫСТРАЯ ЗАЯВКА", "ТЕЗ АРЫЗ")}
        </p>
        <h2>
          {review
            ? t("Всё верно?", "Туурабы?")
            : target?.name || t("Кого ищем?", "Кимди издейбиз?")}
        </h2>
        {sight && (
          <>
            <small>
              №{target.id.slice(0, 8)} ·{" "}
              {t("Свидетельство", "Күбөнүн маалыматы")}
            </small>
            <WitnessPrivacy t={t} />
          </>
        )}
        {!sight && (
          <p className="hint">
            {t(
              "Учебная версия. Только вымышленные данные. Заявка не заменяет обращения в милицию.",
              "Сыноо үчүн гана. Ойдон чыгарылган маалыматтарды колдонуңуз. Арыз милицияга кайрылууну алмаштырбайт.",
            )}
          </p>
        )}
        {!review ? (
          <>
            {!sight && (
              <>
                {field(
                  "name",
                  t("Имя пропавшего", "Жоголгон адамдын аты"),
                  t("Например, Айдана", "Мисалы, Айдана"),
                )}
              </>
            )}
            {field(
              "place",
              t("Где видели в последний раз?", "Акыркы жолу кайда көрдүңүз?"),
              t("Район, улица или ориентир", "Район, көчө же белги"),
            )}
            {sight && (
              <>
                {field(
                  "date",
                  t(
                    "Когда видели? · Время Бишкека",
                    "Качан көрдүңүз? · Бишкек убактысы",
                  ),
                  "",
                  "datetime-local",
                )}
                <WitnessFields a={a} set={set} t={t} offline={offline} />
                <label>
                  {t("Что заметили?", "Эмне байкадыңыз?")}
                  <textarea
                    value={a.description}
                    maxLength={1000}
                    onChange={(e) => edit("description", e.target.value)}
                  />
                </label>
              </>
            )}
            <label className="file">
              <Camera />
              {a.photo
                ? t("Заменить фото", "Алмаштыруу")
                : t(
                    "Добавить фото · необязательно",
                    "Сүрөт кошуу · милдеттүү эмес",
                  )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  e.target.value = "";
                  B(true);
                  E("");
                  try {
                    edit("photo", await resize(f));
                  } catch {
                    E(
                      t(
                        "Выберите JPG, PNG или WebP до 10 МБ",
                        "10 МБ чейин JPG, PNG же WebP тандаңыз",
                      ),
                    );
                  } finally {
                    B(false);
                  }
                }}
              />
            </label>
            {a.photo && (
              <>
                <img className="photo" src={a.photo} alt={t("Фото", "Сүрөт")} />
                <button
                  type="button"
                  className="link"
                  onClick={() => edit("photo", "")}
                >
                  {t("Убрать фото", "Өчүрүү")}
                </button>
              </>
            )}
            {field(
              "contact",
              t("Телефон для связи", "Байланыш телефону"),
              "+996 000 000 000",
              "tel",
            )}
            <small>
              {t(
                "Контакт доступен вам и координаторам.",
                "Байланыш сизге жана координаторлорго гана көрүнөт.",
              )}
            </small>
          </>
        ) : (
          <>
            {a.photo && <img className="photo" alt={a.name} src={a.photo} />}
            <div className="hint">
              {target?.name || a.name}
              <br />
              {a.place} {a.date.replace("T", " ")}
              <br />
              {sight && a.details?.direction && (
                <>
                  {t("Направление", "Багыт")} · {a.details.direction}
                  <br />
                </>
              )}
              {a.description}
              <br />
              {a.contact}
            </div>
            {sight && (
              <WitnessMap t={t} details={a.details} offline={offline} />
            )}
            <button type="button" className="link" onClick={() => move(false)}>
              {t("Изменить", "Өзгөртүү")}
            </button>
            {!sight && (
              <label className="tick">
                <input required type="checkbox" />
                {t(
                  "В тестовом сценарии заявление зарегистрировано в милиции",
                  "Сыноодо арыз милицияга катталган",
                )}
              </label>
            )}
            <label className="tick">
              <input required type="checkbox" />
              {t(
                "Согласен на обработку тестовых данных. Автоматической публикации нет.",
                "Сыноо маалыматтарын иштетүүгө макулмун. Автоматтык жарыялоо жок.",
              )}
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {review && sight && uid && (
          <small className="localhint">
            {t(
              "Без сети сообщение встанет в очередь. После завершения поиска новые свидетельства не принимаются.",
              "Интернетсиз билдирүү кезекке коюлат. Издөө аяктаганда жаңы билдирүүлөр кабыл алынбайт.",
            )}
          </small>
        )}
        {review && !sight && uid && (
          <small className="localhint">
            {t(
              "При потере сети заявка останется в очереди на этом устройстве и отправится при восстановлении связи.",
              "Байланыш үзүлсө, арыз түзмөктөгү кезекте сакталып, байланыш келгенде жөнөтүлөт.",
            )}
          </small>
        )}
        <button className="cta" type="submit">
          {busy
            ? "…"
            : review
              ? sight
                ? t("Отправить координатору", "Координаторго жөнөтүү")
                : t("Отправить на проверку", "Текшерүүгө жөнөтүү")
              : t("Проверить данные", "Маалыматты текшерүү")}
          <ArrowRight size={19} />
        </button>
        {!correction && !sight && !review && (
          <button className="link" type="button" onClick={() => full(a)}>
            {t("Заполнить подробную анкету", "Толук арызды толтуруу")}
          </button>
        )}
      </fieldset>
    </form>
  );
}
export function Exports({ png, t }: { png: string; t: Translate }) {
  const [error, E] = useState("");
  async function output(story = false, share = false) {
    E("");
    try {
      let src = png;
      if (story) {
        const c = document.createElement("canvas");
        c.width = 1080;
        c.height = 1920;
        const g = c.getContext("2d")!,
          img = new Image();
        img.src = png;
        await img.decode();
        const scale = Math.min(c.width / img.width, c.height / img.height),
          w = scale * img.width,
          h = scale * img.height;
        g.fillStyle = "#10243f";
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, (1080 - w) / 2, (1920 - h) / 2, w, h);
        src = c.toDataURL();
      }
      if (share && navigator.share) {
        const blob = await (await fetch(src)).blob(),
          files = [new File([blob], "polaris-demo.png", { type: "image/png" })];
        if (navigator.canShare?.({ files }))
          return await navigator.share({ files });
      }
      await download(src);
    } catch (e: any) {
      if (e.name !== "AbortError") E(e.message);
    }
  }
  return (
    <div className="exports">
      <img
        width="100%"
        src={png}
        alt={t("Учебная ориентировка", "Сыноо издөө барагы")}
      />
      <button className="cta" onClick={() => output()}>
        {t("Сохранить PNG", "PNG сактоо")}
      </button>
      <button className="cta second" onClick={() => output(true)}>
        {t("Сторис · PNG", "Сторис · PNG")} 1080 × 1920
      </button>
      <button className="link" onClick={() => window.print()}>
        {t("Печать / сохранить PDF", "Басып чыгаруу / PDF сактоо")}
      </button>
      {typeof navigator.share === "function" && (
        <button className="link" onClick={() => output(false, true)}>
          {t("Поделиться образцом", "Үлгүнү бөлүшүү")}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export function Team({ t }: { t: Translate }) {
  const [zones, S] = useState<number[]>(
      () =>
        JSON.parse(localStorage.getItem("polaris-demo-zones") || "null") ||
        Array(9).fill(0),
    ),
    [zone, Q] = useState(4),
    [route, T] = useState(false);
  const states = [
    t("Свободно", "Бош"),
    t("В работе", "Иш жүрүүдө"),
    t("Осмотрено", "Каралды"),
  ];
  function name(n: number) {
    return "АБВ"[Math.floor(n / 3)] + (1 + (n % 3));
  }
  return (
    <div className="stack">
      <h2>{t("Квадраты поиска", "Издөө аймактары")}</h2>
      <small>
        {t("Осмотрено", "Каралды")} {zones.filter((s) => s === 2).length} / 9 ·
        Демо
      </small>
      <div className="zones">
        {zones.map((s, n) => (
          <button
            key={n}
            className={
              (zone === n ? "selected " : "") + (s === 2 ? "checked" : "")
            }
            aria-pressed={zone === n}
            onClick={() => Q(n)}
          >
            {name(n)}
            <span>{states[s]}</span>
          </button>
        ))}
        {route && (
          <svg
            aria-label={t("Демо-маршрут", "Сыноо багыты")}
            viewBox="0 0 300 300"
            preserveAspectRatio="none"
          >
            <path
              d="M12 14L12 84L91 89L111 78L112 16L187 15L185 92L110 106L110 184L190 186"
              stroke="#1561b2"
              strokeWidth="4"
              fill="none"
            />
            <circle
              cx="190"
              cy="186"
              r="7"
              fill="#1464bc"
              stroke="white"
              strokeWidth="2"
            />
          </svg>
        )}
      </div>
      <h3>
        {t("Участок", "Аймак")} {name(zone)}
      </h3>
      <div className="zoneButtons">
        {states.map((v, k) => (
          <button
            key={v}
            aria-pressed={zones[zone] === k}
            onClick={() => {
              const next = zones.map((s, n) => (n === zone ? k : s));
              S(next);
              localStorage.setItem("polaris-demo-zones", JSON.stringify(next));
            }}
          >
            {v}
          </button>
        ))}
      </div>
      <button className="cta second" onClick={() => T(!route)}>
        <LocateFixed size={19} />
        {route
          ? t("Скрыть маршрут", "Багытты жашыруу")
          : t("Пример маршрута", "Багыттын мисалы")}
      </button>
      <p className="hint">
        {t(
          "Учебная схема. Статусы хранятся только на этом устройстве. GPS и синхронизация отрядов отключены.",
          "Сыноо схемасы. Абал ушул түзмөктө гана сакталат. GPS жана топторду шайкештештирүү өчүк.",
        )}
      </p>
    </div>
  );
}
