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
  return id === "sex"
    ? value === "male"
      ? t("Мужской", "Эркек")
      : t("Женский", "Аял")
    : value;
}
export function Details({
  a,
  t,
  edit,
}: {
  a: Answers;
  t: Translate;
  edit?: (step: number) => void;
}) {
  return (
    <div className="details">
      {questionnaire(t).map(({ title, fields }, i) => (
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
  uid,
  t,
  exit,
  send,
}: {
  uid: string;
  t: Translate;
  exit: (saved: boolean) => void;
  send: (c: Case) => Promise<void>;
}) {
  const key = "polaris:draft:" + (uid || "demo");
  const [saved, setSaved] = useState(() => localStorage.getItem(key));
  const [a, set] = useState<Answers>({ city: "Бишкек" });
  const [step, go] = useState(0),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [editing, edit] = useState(false);
  const sections = questionnaire(t);
  function move(n: number) {
    go(n);
    fail("");
    window.scrollTo(0, 0);
  }
  function change(id: string, v: string) {
    set((prev) => {
      const next = { ...prev, [id]: v };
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
  const description = summary(a, t);
  const place = [a.city, a.place, a.street].filter(Boolean).join(", ");
  const sexOptions = sexes.map((s) => [s, display("sex", s, t)]);
  function saveDraft() {
    try {
      localStorage.setItem(key, JSON.stringify({ a, step }));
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
      move(draft.step);
      setSaved(null);
      return;
    }
    if (step === 3 && !age(a)) {
      fail(
        t(
          "Дата исчезновения раньше года рождения. Проверьте обе даты.",
          "Жоголгон күн туулган жылдан эрте. Даталарды текшериңиз.",
        ),
      );
      return;
    }
    if (step < 8) {
      move(editing && !(step === 2 && !age(a)) ? 8 : step + 1);
      return;
    }
    wait(true);
    fail("");
    const { photo = "", ...details } = a;
    try {
      await send({
        ...blank,
        id: crypto.randomUUID(),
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
      localStorage.removeItem(key);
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
            maxLength={type === "url" ? 250 : 70}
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
  const check = (id: string, label: string) =>
    field({ id, label, type: "check", required: true, hint: "" });
  return (
    <form key={step} className="report" onSubmit={submit} autoComplete="off">
      <fieldset disabled={busy}>
        <div className="bar">
          <button
            type="button"
            className="link"
            onClick={() => {
              if (!step) exit(false);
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
        {step === 0 ? (
          <>
            <h2>{t("Перед подачей заявки", "Арыз берерден мурун")}</h2>
            <p className="notice">
              {t(
                "Учебная версия. Используйте только вымышленные данные и тестовые фото. Заявка волонтёрам не заменяет обращения в милицию.",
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
        ) : step === 8 ? (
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
              {t("Шаг", "Кадам")} {step} / 7 ·{" "}
              {t("Тестовая заявка", "Сыноо арызы")}
            </p>
            <progress
              aria-label={t("Прогресс", "Жүрүшү")}
              value={step}
              max={7}
            />
            <h2>{sections[step - 1].title}</h2>
            {step === 5 || step === 7 ? (
              <p className="notice">
                <LockKeyhole size={16} />{" "}
                {t(
                  "Эти данные видны вам и координаторам. В ориентировку они не попадут.",
                  "Бул маалыматтар сизге жана координаторлорго гана көрүнөт. Издөө барагына кирбейт.",
                )}
              </p>
            ) : step === 6 ? (
              <p>
                {t(
                  "До трёх фото по 10 МБ. В ориентировку попадёт только портрет.",
                  "Ар бири 10 МБ чейин үч сүрөт. Баракка портрет гана кошулат.",
                )}
              </p>
            ) : null}
            <small>{t("* Обязательные поля", "* Милдеттүү талаалар")}</small>
            {sections[step - 1].fields.map(field)}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="cta" type="submit">
          {busy
            ? "…"
            : step === 8
              ? t("Отправить заявку", "Арызды жөнөтүү")
              : saved
                ? t("Продолжить черновик", "Долбоорду улантуу")
                : editing || step === 7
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
