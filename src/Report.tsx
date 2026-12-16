import { Choices, formatChoices, hasChoices } from "./choices";
import React, { useState } from "react";
import { ArrowRight, ChevronLeft, ImagePlus, LockKeyhole } from "lucide-react";
import { blank, districts, resize, type Case } from "./data";
import {
  questionnaire,
  age,
  summary,
  type Answers,
  type Translate,
} from "./questions";
import "./report.css";
const sexes = ["male", "female"];
function display(id: string, value: string, t: Translate) {
  return id === "sex" && sexes.includes(value)
    ? value === "male"
      ? t("Мужской", "Эркек")
      : t("Женский", "Аял")
    : value;
}
function steps(t: Translate) {
  const [report, person, where, looks, health, photos, contacts] =
    questionnaire(t);
  return [
    {
      title: t("Кого ищем?", "Кимди издейбиз?"),
      fields: [...person.fields, ...report.fields],
    },
    {
      ...where,
      fields: where.fields.map((f) =>
        f.id === "direction"
          ? {
              ...f,
              label: t(
                "Куда направлялся или собирался пойти?",
                "Кайда бараткан же барууну пландаган?",
              ),
            }
          : f,
      ),
    },
    {
      ...looks,
      fields: [
        ...looks.fields,
        {
          id: "length",
          label: t("Длина волос", "Чачтын узундугу"),
          type: "text",
          required: false,
          hint: "",
        },
      ],
    },
    {
      title: t("Фотографии и помощь", "Сүрөттөр жана жардам"),
      fields: [...photos.fields, ...health.fields],
    },
    contacts,
  ];
}
export function Details({
  a: raw,
  t,
  edit,
}: {
  a: Answers;
  t: Translate;
  edit?: (step: number) => void;
}) {
  const a = formatChoices(raw, t);
  return (
    <div className="details">
      {steps(t).map(({ title, fields }, i) => (
        <section key={i}>
          <div className="bar">
            <strong>
              {i + 1}. {title}
            </strong>
            {edit && (
              <button type="button" onClick={() => edit(i + 1)}>
                {t("Изменить", "Өзгөртүү")}
              </button>
            )}
          </div>
          <dl>
            {fields.map(
              ({ id, label, type }) =>
                a[id] && (
                  <div key={id}>
                    <dt>{label}</dt>
                    <dd>
                      {type === "photo" ? (
                        <img src={a[id]} alt={label} />
                      ) : type === "check" ? (
                        "✓"
                      ) : (
                        display(id, a[id], t)
                      )}
                    </dd>
                  </div>
                ),
            )}
          </dl>
          {!fields.some((f) => a[f.id]) && (
            <small>{t("Нет сведений", "Маалымат жок")}</small>
          )}
        </section>
      ))}
    </div>
  );
}
function today() {
  const d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export function Report({
  personal,
  correction,
  uid,
  initial,
  t,
  exit,
  send,
}: {
  personal?: { full_name: string; contact_email: string; phone: string };
  uid: string;
  initial?: Case;
  correction?: boolean;
  t: Translate;
  exit: (saved: boolean) => void;
  send: (c: Case) => Promise<void>;
}) {
  const key =
    "polaris:draft:" +
    (uid || "demo") +
    (initial?.id || "") +
    (correction ? ":revision:" + (initial?.revision ?? 0) : "");
  const [saved, setSaved] = useState(() => localStorage.getItem(key));
  const [a, set] = useState<Answers>({
    city: "Бишкек",
    ...(correction && initial
      ? {
          ...initial.details,
          photo: initial.photo,
          contact: initial.contact,
          date: initial.date,
          district: initial.district,
          first: initial.details?.first || initial.name,
          place: initial.details?.place || initial.place,
        }
      : initial
        ? {
            first: initial.name,
            place: initial.place,
            contact: initial.contact,
            photo: initial.photo,
            parent: initial.id,
          }
        : {}),
  });
  const [step, go] = useState(correction && !saved ? 1 : 0),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [editing, edit] = useState(false);
  const [auto, stored] = useState<null | boolean>(null);
  React.useEffect(() => {
    if (
      saved ||
      !step ||
      (!correction &&
        step === 1 &&
        Object.keys(a).every((k) => ["city", "police", "rules"].includes(k)))
    )
      return;
    try {
      localStorage.setItem(key, JSON.stringify({ a, step, version: 4 }));
      stored(true);
    } catch {
      stored(false);
    }
  }, [a, step, key, saved]);
  const sections = steps(t);
  function move(n: number) {
    go(n);
    fail("");
    window.scrollTo(0, 0);
  }
  function change(id: string, v: string) {
    set((prev) => {
      const next = { ...prev, [id]: v };
      if (id === "health9" && v) delete next.needs;
      if (id === "unknown" && v) delete next.time;
      if (id.startsWith("health") && v)
        for (const k of Object.keys(next)) {
          if (
            k.startsWith("health") &&
            k !== id &&
            (k === "health9" || id === "health9")
          )
            delete next[k];
        }
      return next;
    });
  }
  const name = [a.surname, a.first, a.middle].filter(Boolean).join(" ");
  const description = summary(formatChoices(a, t, true), t);
  const place = [a.city, a.place, a.street].filter(Boolean).join(", ");
  const sexOptions = sexes.map((s) => [s, display("sex", s, t)]);
  function saveDraft() {
    try {
      localStorage.setItem(key, JSON.stringify({ a, step, version: 4 }));
      exit(true);
    } catch {
      fail(
        t(
          "Не хватило места для черновика. Уберите фото или продолжите заполнение.",
          "Орун жетишсиз. Сүрөттү алып салыңыз же улантыңыз.",
        ),
      );
    }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (step === 0 && saved) {
      const draft = JSON.parse(saved);
      set({ ...draft.a, police: "yes", rules: "yes" });
      if (draft.version !== 4) {
        const legacy: Answers = { ...draft.a, police: "yes", rules: "yes" };
        legacy.direction = [legacy.direction, legacy.plans]
          .filter(Boolean)
          .join(" · ");
        delete legacy.plans;
        for (const id of Object.keys(legacy)) {
          if (!hasChoices(id) || !legacy[id]) continue;
          if (id === "sex") legacy.pick_sex = legacy.sex === "male" ? "0" : "1";
          else {
            legacy["pick_" + id] = "other";
            legacy["custom_" + id] = legacy[id];
          }
          delete legacy[id];
        }
        set(legacy);
        move(1);
      } else move(draft.step);
      setSaved(null);
      return;
    }
    if (step === 2 && !age(a)) {
      fail(
        t(
          "Дата исчезновения раньше года рождения. Проверьте обе даты.",
          "Жоголгон күн туулган жылдан эрте. Даталарды текшериңиз.",
        ),
      );
      return;
    }
    if (step < 6) {
      move(editing && !(step === 1 && !age(a)) ? 6 : step + 1);
      return;
    }
    wait(true);
    fail("");
    const { photo = "", ...details } = formatChoices(a, t);
    try {
      await send({
        ...blank,
        id: correction && initial ? initial.id : crypto.randomUUID(),
        owner: uid,
        name,
        age: age(a),
        date: a.date,
        district: a.district,
        place,
        description,
        photo,
        contact: a.contact,
        details,
      });
      try {
        localStorage.removeItem(key);
      } catch {}
    } catch (e: any) {
      fail(
        e.message?.includes("details")
          ? t(
              "Добавьте колонку details в Supabase. Инструкция в migrations/questionnaire.sql.",
              "Supabase базасына details тилкесин кошуңуз. migrations/questionnaire.sql",
            )
          : e.message || t("Ошибка отправки", "Жөнөтүүдө ката кетти"),
      );
    } finally {
      wait(false);
    }
  }
  function field({
    id,
    label,
    type,
    required,
    hint,
  }: ReturnType<typeof questionnaire>[number]["fields"][number]) {
    if (hasChoices(id))
      return <Choices key={id} id={id} label={label} a={a} t={t} set={set} />;
    if (id === "time" && a.unknown) return null;
    const value = a[id] || "";
    const props = {
      name: id,
      value,
      required,
      onChange: (
        e: React.ChangeEvent<
          HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        >,
      ) => change(id, e.target.value),
    };
    const choices =
      type === "district" ? districts.map((d) => [d, d]) : sexOptions;
    const text = label + (required ? " *" : "");
    if (type === "check")
      return (
        <label key={id} className="tick">
          <input
            type="checkbox"
            name={id}
            required={required}
            checked={!!value}
            onChange={(e) => change(id, e.target.checked ? "yes" : "")}
          />
          {text}
        </label>
      );
    if (type === "photo")
      return (
        <div className="upload" key={id}>
          {value && <img alt={label} src={value} />}
          <label>
            <ImagePlus size={19} />
            {label} ·{" "}
            {value ? t("Заменить", "Алмаштыруу") : t("Добавить", "Кошуу")}
            <input
              type="file"
              name={id}
              accept="image/jpeg,image/png,image/webp"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                wait(true);
                fail("");
                try {
                  change(id, await resize(file));
                } catch {
                  fail(
                    t(
                      "Выберите JPG, PNG или WebP до 10 МБ.",
                      "10 МБ чейин JPG, PNG же WebP тандаңыз.",
                    ),
                  );
                } finally {
                  wait(false);
                }
              }}
            />
          </label>
          {value && (
            <button type="button" onClick={() => change(id, "")}>
              {t("Убрать", "Өчүрүү")}
            </button>
          )}
        </div>
      );
    return (
      <label key={id}>
        {text}
        {type === "long" ? (
          <textarea {...props} maxLength={500} />
        ) : type === "district" || type === "select" ? (
          <select {...props}>
            <option value="">{t("Выберите", "Тандаңыз")}</option>
            {choices.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        ) : (
          <input
            {...props}
            type={type}
            placeholder={hint || (type === "url" ? "https://…" : "")}
            maxLength={type === "url" ? 250 : id === "direction" ? 160 : 70}
            min={
              type === "number"
                ? id === "year"
                  ? new Date().getFullYear() - 125
                  : 1
                : undefined
            }
            max={
              type === "date"
                ? today()
                : type === "number"
                  ? id === "year"
                    ? new Date().getFullYear()
                    : id === "height"
                      ? 280
                      : 650
                  : undefined
            }
            pattern={
              type === "tel"
                ? "[+]?[0-9](?:[ ]?[0-9]){8,14}"
                : type === "text"
                  ? ".*\\S.*"
                  : undefined
            }
            title={
              type === "tel"
                ? t(
                    "От 9 до 15 цифр, можно с + и пробелами",
                    "9–15 сан, + жана боштук колдонсо болот",
                  )
                : undefined
            }
            onBlur={(e) => {
              if (type === "text") change(id, e.target.value.trim());
            }}
          />
        )}
        {id === "year" && age(a) && (
          <small>
            {t("Примерный возраст", "Болжолдуу жашы")} ≈ {age(a)}
          </small>
        )}
      </label>
    );
  }
  function fields(ids: string) {
    return ids
      .split(" ")
      .map((id) => field(sections[step - 1].fields.find((f) => f.id === id)!));
  }
  function optional(title: string, ids: string) {
    return (
      <details
        className="fold"
        open={ids.split(" ").some((id) => !!a[id]) || undefined}
      >
        <summary>{title}</summary>
        {fields(ids)}
      </details>
    );
  }
  const privateNote = (
    <p className="notice">
      <LockKeyhole size={16} />{" "}
      {t(
        "Эти данные видны вам и координаторам. В ориентировку они не попадут.",
        "Бул маалыматтар сизге жана координаторлорго гана көрүнөт. Издөө барагына кирбейт.",
      )}
    </p>
  );
  function pageFields() {
    switch (step) {
      case 1:
        return (
          <>
            {fields("surname first middle year sex")}
            <h3>{t("Заявление в милиции", "Милицияга берилген арыз")}</h3>
            {fields("report office")}
            {optional(
              t("Данные следователя", "Тергөөчүнүн маалыматтары"),
              "officer officerPhone",
            )}
          </>
        );
      case 2:
        return (
          <>
            {fields(
              "date unknown time city district place street landmark direction events",
            )}
          </>
        );
      case 3:
        return (
          <>
            <small>
              {t(
                "Заполните только то, что помните.",
                "Эсиңизде болгондорду гана толтуруңуз.",
              )}
            </small>
            <div className="sizes">{fields("height weight")}</div>
            <details className="fold">
              <summary>
                {t(
                  "Телосложение, волосы и глаза",
                  "Дене түзүлүшү, чачы жана көзү",
                )}
              </summary>
              {fields("build length")}
              {a.pick_length !== "3" && fields("hair")}
              {fields("eyes")}
            </details>
            {fields("marks")}
            {["scars", "tattoos", "spots"]
              .filter((id) => a[id] !== undefined)
              .map((id) => fields(id))}
            <h3>{t("Во что был одет человек?", "Кандай кийим кийген?")}</h3>
            {fields("top")}
            {optional(
              t("Брюки, юбка и обувь", "Шым, юбка жана бут кийим"),
              "bottom shoes",
            )}
            {fields("accessories belongings other")}
          </>
        );
      case 4:
        return (
          <>
            <p>
              {t(
                "До трёх фото по 10 МБ. Для ориентировки выберите портрет.",
                "Ар бири 10 МБ чейин үч сүрөт. Издөө барагына портрет тандаңыз.",
              )}
            </p>
            {fields("photo full extra")}
            {optional(
              t(
                "Контакты пропавшего и соцсети",
                "Жоголгон адамдын байланыштары",
              ),
              "missingPhone instagram facebook social",
            )}
            <details className="fold">
              <summary>
                {t("Здоровье и помощь", "Ден соолук жана жардам")}
              </summary>
              {privateNote}
              {fields(
                "health0 health1 health2 health3 health4 health5 health6 health7 health8 health9",
              )}
              {!a.health9 && fields("needs")}
            </details>
          </>
        );
      case 5:
        return (
          <>
            {privateNote}
            {personal &&
              (personal.full_name ||
                personal.phone ||
                personal.contact_email) && (
                <button
                  className="link"
                  type="button"
                  onClick={() =>
                    set((prev) => ({
                      ...prev,
                      reporter: prev.reporter || personal.full_name,
                      contact: prev.contact || personal.phone,
                      email: prev.email || personal.contact_email,
                    }))
                  }
                >
                  {t("Заполнить из профиля", "Профилден толтуруу")}
                </button>
              )}
            {sections[4].fields.map(field)}
          </>
        );
    }
  }
  const check = (id: string, label: string) =>
    field({ id, label, type: "check", required: true, hint: "" });
  return (
    <form
      key={step}
      className="report"
      onInvalid={(e) => {
        const group = (e.target as HTMLElement).closest("details");
        if (group) group.open = true;
      }}
      onSubmit={submit}
      autoComplete="off"
    >
      <fieldset disabled={busy}>
        <div className="bar">
          <button
            type="button"
            className="link"
            onClick={() => {
              if (!step || (step === 1 && correction)) exit(false);
              else {
                edit(false);
                move(step - 1);
              }
            }}
          >
            <ChevronLeft size={18} />
            {t("Назад", "Артка")}
          </button>
          {step > 0 && (
            <button type="button" onClick={saveDraft}>
              {t("Сохранить и выйти", "Сактап чыгуу")}
            </button>
          )}
        </div>
        {auto !== null && step > 0 && (
          <small className={auto ? "localhint" : "draftwarning"}>
            {auto
              ? t(
                  "Черновик сохранён на устройстве",
                  "Долбоор түзмөктө сакталды",
                )
              : t(
                  "Черновик не сохранён. Проверьте свободное место.",
                  "Долбоор сакталган жок. Бош орунду текшериңиз.",
                )}
          </small>
        )}
        {correction && (
          <p className="hint">
            {t("Уточнение заявки", "Арызды тактоо")} №{initial?.id.slice(0, 8)}{" "}
            · {initial?.feedback}
          </p>
        )}
        {step === 0 ? (
          <>
            <h2>{t("Перед подачей заявки", "Арыз берерден мурун")}</h2>
            <p className="notice">
              {t(
                "Учебная версия. Используйте только вымышленные данные и тестовые фото. Заявка в POLARIS не заменяет обращения в милицию.",
                "Сыноо үчүн гана. Ойдон чыгарылган маалыматтарды жана сыноо сүрөттөрүн колдонуңуз. Арыз милицияга кайрылууну алмаштырбайт.",
              )}
            </p>
            <p>
              {t(
                "По условиям демо сначала нужно зарегистрировать заявление в милиции. Координатор проверит регистрацию отдельно.",
                "Сыноодо алгач арызды милицияга каттоо керек. Координатор каттоону өзүнчө текшерет.",
              )}
            </p>
            <strong>
              {t("Правила SOB.KG в демо", "Сыноодогу SOB.KG эрежелери")}
            </strong>
            <p>
              {t(
                "Право публикации остаётся за SOB.KG. Не меняйте ориентировку, не добавляйте текст, фото или обещания вознаграждения. Без согласования публикацию могут отклонить или удалить.",
                "Жарыялоо укугу SOB.KG уюмунда. Баракты өзгөртпөңүз, текст, сүрөт же сыйлык убадасын кошпоңуз. Макулдашылбаган жарыя четке кагылышы же өчүрүлүшү мүмкүн.",
              )}
            </p>
            {check(
              "police",
              t(
                "В тестовом сценарии заявление зарегистрировано в милиции",
                "Сыноодо арыз милицияда катталган",
              ),
            )}
            {check(
              "rules",
              t(
                "Я прочитал и принимаю правила",
                "Эрежелерди окудум жана кабыл алам",
              ),
            )}
            {saved && (
              <button
                type="button"
                className="link"
                onClick={() => {
                  if (
                    confirm(
                      t(
                        "Удалить черновик с устройства?",
                        "Долбоорду түзмөктөн өчүрөсүзбү?",
                      ),
                    )
                  ) {
                    localStorage.removeItem(key);
                    setSaved(null);
                  }
                }}
              >
                {t("Удалить черновик", "Долбоорду өчүрүү")}
              </button>
            )}
          </>
        ) : step === 6 ? (
          <>
            <h2>{t("Проверьте заявку", "Арызды текшериңиз")}</h2>
            <p className="notice">
              {t("Для учебной ориентировки", "Окуу үчүн издөө барагына")}
              <br />
              <strong>
                {name} · ≈ {age(a)}
              </strong>
              <br />
              {a.date} {a.time} · {a.district}
              <br />
              {place}
              <br />
              {description}
            </p>
            <Details
              a={a}
              t={t}
              edit={(n) => {
                edit(true);
                move(n);
              }}
            />
          </>
        ) : (
          <>
            <p className="count">
              {t("Шаг", "Кадам")} {step} / 5 ·{" "}
              {t("Тестовая заявка", "Сыноо арызы")}
            </p>
            <progress
              aria-label={t("Прогресс", "Жүрүшү")}
              value={step}
              max={5}
            />
            <h2>{sections[step - 1].title}</h2>
            {step !== 3 && step !== 4 && (
              <small>{t("* Обязательные поля", "* Милдеттүү талаалар")}</small>
            )}
            {pageFields()}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {step === 6 && uid && (
          <small className="localhint">
            {t(
              "Без сети заявка сохранится в очереди и отправится при восстановлении связи.",
              "Интернетсиз арыз кезекте сакталып, байланыш келгенде жөнөтүлөт.",
            )}
          </small>
        )}
        <button className="cta" type="submit">
          {busy
            ? "…"
            : step === 6
              ? correction
                ? t("Отправить уточнения", "Тактоолорду жөнөтүү")
                : t("Отправить заявку", "Арызды жөнөтүү")
              : saved
                ? t("Продолжить черновик", "Долбоорду улантуу")
                : editing || step === 5
                  ? t("Проверить заявку", "Арызды текшерүү")
                  : t("Продолжить", "Улантуу")}
          <ArrowRight />
        </button>
        {step > 0 && (
          <small>
            {t(
              "Черновик сохраняется только в этом браузере на устройстве.",
              "Долбоор ушул түзмөктүн браузеринде гана сакталат.",
            )}
          </small>
        )}
      </fieldset>
    </form>
  );
}
