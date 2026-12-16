import { useState, useEffect, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  KeyRound,
  Languages,
  LogOut,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  ShieldCheck,
  Trash2,
  Eye,
  EyeOff,
} from "lucide-react";
import { db, type Case } from "./data";
import { clearPersonalDrafts, hasPending } from "./offline";
import { verdict } from "./Witness";
import type { Translate } from "./questions";
import "./profile.css";

type Personal = {
  full_name: string;
  phone: string;
  contact_email: string;
  avatar: string;
};
const blank: Personal = {
  full_name: "",
  phone: "",
  contact_email: "",
  avatar: "",
};
export function usePersonal(user: User | null, online: boolean) {
  const uid = user?.id;
  const [state, set] = useState<{
    id: string;
    profile: Personal;
    ready: boolean;
    failed?: boolean;
  }>();
  const [version, retry] = useState(0);
  const registered = user?.user_metadata?.full_name;
  const base = {
    ...blank,
    full_name: typeof registered === "string" ? registered : "",
    contact_email: user?.email || "",
    phone: user?.phone ? "+" + user.phone.replace(/^\+/, "") : "",
  };
  useEffect(() => {
    let live = true;
    if (!uid) {
      set(undefined);
      return;
    }
    if (!db || !online) return;
    db.from("polaris_profiles")
      .select("full_name,phone,contact_email,avatar")
      .eq("id", uid)
      .maybeSingle()
      .then(({ data, error }) => {
        if (live)
          set({
            id: uid,
            profile: data ?? base,
            ready: !error,
            failed: !!error,
          });
      });
    return () => {
      live = false;
    };
  }, [uid, online, version]);
  return {
    data: state?.id === uid && state ? state.profile : base,
    ready: state?.id === uid && !!state?.ready,
    failed: state?.id === uid && !!state?.failed,
    retry: () => retry((n) => n + 1),
    saved: (profile: Personal) => {
      if (uid) set({ id: uid, profile, ready: true });
    },
  };
}

async function portrait(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 10000000
  )
    throw Error("file");
  const img = await createImageBitmap(file);
  try {
    const c = document.createElement("canvas"),
      side = Math.min(img.width, img.height);
    c.width = c.height = Math.min(288, side);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(
      img,
      (img.width - side) / 2,
      (img.height - side) / 2,
      side,
      side,
      0,
      0,
      c.width,
      c.height,
    );
    return c.toDataURL("image/jpeg", 0.8);
  } finally {
    img.close();
  }
}

type Page =
  "profile" | "edit" | "password" | "delete" | "reports" | "witness" | "logout";
type Props = {
  user: User;
  staff: boolean;
  online: boolean;
  pending: boolean;
  rows: Case[];
  statuses: Record<string, string>;
  stale: boolean;
  language: () => void;
  t: Translate;
  account: ReturnType<typeof usePersonal>;
  open: (item: Case) => void;
  leave: (deleted: boolean) => void;
  refresh: () => void;
};
export function Profile({
  user,
  staff,
  online,
  pending,
  rows,
  statuses,
  stale,
  language,
  t,
  account,
  open,
  leave,
  refresh,
}: Props) {
  const [page, set] = useState<Page>("profile"),
    [form, update] = useState(account.data),
    [busy, B] = useState(false),
    [error, F] = useState(""),
    [success, notify] = useState("");
  const [show, toggle] = useState(false);
  const uid = user.id;
  const name =
    account.data.full_name ||
    user.email?.split("@")[0] ||
    t("Пользователь", "Колдонуучу");
  const personal = rows.filter((row) => row.owner === uid);
  const reports = personal.filter((r) => r.details?.kind !== "sighting");
  const witness = personal.filter((r) => r.details?.kind === "sighting");
  const unfinished = personal.some(
    (x) => !["closed", "rejected", "found"].includes(x.status),
  );
  const titles = {
    profile: t("Профиль", "Профиль"),
    edit: t("Личные данные", "Жеке маалыматтар"),
    password: t("Сменить пароль", "Сырсөздү өзгөртүү"),
    delete: t("Удалить аккаунт", "Аккаунтту өчүрүү"),
    reports: t("Мои заявки", "Менин арыздарым"),
    witness: t("Мои свидетельства", "Менин билдирүүлөрүм"),
    logout: t("Выйти из аккаунта", "Аккаунттан чыгуу"),
  };
  function go(next: Page) {
    F("");
    notify("");
    toggle(false);
    set(next);
    window.scrollTo(0, 0);
  }
  function avatar(p: Personal) {
    return (
      <div className="pfAvatar">
        {p.avatar ? (
          <img alt={t("Фото профиля", "Профиль сүрөтү")} src={p.avatar} />
        ) : (
          <span>
            {(p.full_name || name)
              .split(/\s+/)
              .slice(0, 2)
              .map((word) => word.charAt(0))
              .join("")
              .toUpperCase()}
          </span>
        )}
      </div>
    );
  }
  async function file(f?: File) {
    if (!f) return;
    B(true);
    F("");
    try {
      const avatar = await portrait(f);
      update((old) => ({ ...old, avatar }));
    } catch {
      F(
        t(
          "Выберите JPG, PNG или WebP до 10 МБ.",
          "10 МБ чейинки JPG, PNG же WebP тандаңыз.",
        ),
      );
    } finally {
      B(false);
    }
  }
  const notOnline = t(
    "Для изменений подключитесь к интернету.",
    "Өзгөртүү үчүн интернетке туташыңыз.",
  );
  const pendingMessage = t(
    "Сначала дождитесь отправки очереди в разделе «Заявки».",
    "Адегенде «Арыздар» бөлүмүндөгү кезек жөнөтүлгөнчө күтүңүз.",
  );
  const blocked = t(
    "Есть незавершённые заявки или свидетельства. Дождитесь решения координатора.",
    "Аяктабаган арыздар же билдирүүлөр бар. Координатордун чечимин күтүңүз.",
  );
  const staffOnly = t(
    "Для удаления аккаунта координатора обратитесь в организацию.",
    "Координатордун аккаунтун өчүрүү үчүн уюмга кайрылыңыз.",
  );
  const deletionBlock = !online
    ? notOnline
    : !account.ready
      ? t(
          "Сначала загрузите профиль и повторите попытку.",
          "Адегенде профилди жүктөп, кайра аракет кылыңыз.",
        )
      : staff
        ? staffOnly
        : pending
          ? pendingMessage
          : unfinished
            ? blocked
            : "";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!db || busy) return;
    const values = new FormData(e.currentTarget),
      current = String(values.get("current") || ""),
      next = String(values.get("next") || "");
    F("");
    notify("");
    B(true);
    try {
      if (!online) throw notOnline;
      if (page === "logout") {
        const { error } = await db.auth.signOut({ scope: "local" });
        if (error) throw error;
        leave(false);
        return;
      }
      if (page === "edit") {
        const profile = {
          ...form,
          full_name: form.full_name.trim().replace(/\s+/g, " "),
          phone: form.phone.replace(/[\s()-]/g, ""),
          contact_email: form.contact_email.trim(),
        };
        if (!profile.full_name)
          throw t("Укажите имя и фамилию.", "Аты-жөнүңүздү жазыңыз.");
        if (profile.phone && !/^\+[1-9]\d{7,14}$/.test(profile.phone))
          throw t(
            "Введите телефон с кодом страны, например +996 000 000 000.",
            "Номерди өлкө коду менен жазыңыз, мисалы +996 000 000 000.",
          );
        if (
          profile.contact_email &&
          !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(profile.contact_email)
        )
          throw t("Проверьте адрес почты.", "Почта дарегин текшериңиз.");
        const { data, error } = await db
          .from("polaris_profiles")
          .upsert({ id: uid, ...profile })
          .select("id")
          .single();
        if (error || data?.id !== uid) throw error;
        account.saved(profile);
        go("profile");
        notify(t("Профиль сохранён", "Профиль сакталды"));
        return;
      }
      if (page !== "password" && page !== "delete") return;
      if (page === "password" && next !== values.get("repeat"))
        throw t("Новые пароли не совпадают.", "Жаңы сырсөздөр дал келген жок.");
      if (page === "password" && next === current)
        throw t("Выберите другой пароль.", "Башка сырсөз тандаңыз.");
      if (page === "delete") {
        if (deletionBlock) throw deletionBlock;
        if (await hasPending(uid)) throw pendingMessage;
      }
      const {
        data: { user: me },
      } = await db.auth.getUser();
      if (!me || me.id !== uid || (!me.email && !me.phone))
        throw t("Войдите в аккаунт заново.", "Аккаунтка кайра кириңиз.");
      const check = await db.auth.signInWithPassword(
        me.email
          ? { email: me.email, password: current }
          : { phone: me.phone!, password: current },
      );
      if (check.error) throw check.error;
      if (check.data.user?.id !== uid) throw Error("profile_identity");
      if (page === "password") {
        const { error } = await db.auth.updateUser({
          password: next,
          current_password: current,
        });
        if (error) throw error;
        go("profile");
        notify(t("Пароль изменён", "Сырсөз өзгөртүлдү"));
      } else {
        const { error } = await db.rpc("polaris_delete_self", {
          p_confirm: uid,
        });
        if (error) throw error;
        clearPersonalDrafts(uid);
        await db.auth.signOut({ scope: "local" }).catch(() => undefined);
        leave(true);
      }
    } catch (err: any) {
      const code = err?.code || err?.message;
      F(
        typeof err === "string"
          ? err
          : code === "invalid_credentials"
            ? t("Проверьте текущий пароль.", "Учурдагы сырсөздү текшериңиз.")
            : err?.message === "profile_staff"
              ? staffOnly
              : err?.message === "profile_pending"
                ? blocked
                : code === "weak_password"
                  ? t(
                      "Нужен более надёжный пароль.",
                      "Татаалыраак сырсөз керек.",
                    )
                  : /rate_limit/.test(code)
                    ? t(
                        "Слишком много попыток. Попробуйте позже.",
                        "Кийинчерээк кайталаңыз.",
                      )
                    : t(
                        "Не удалось завершить действие. Проверьте соединение и войдите заново.",
                        "Аракет аткарылган жок. Байланышты текшерип, кайра кириңиз.",
                      ),
      );
    } finally {
      B(false);
    }
  }
  const role = staff
    ? t("Координатор", "Координатор")
    : t("Заявитель", "Арыз ээси");
  const status = success && (
    <div className="pfOk" role="status">
      <Check size={18} />
      {success}
    </div>
  );
  const history = page === "reports" ? reports : witness;
  if (page === "profile")
    return (
      <section className="pf">
        <h2>{titles.profile}</h2>
        {status}
        <div className="pfCard">
          <div className="pfIdentity">
            {avatar(account.data)}
            <div>
              <h3>{name}</h3>
              <span>{role}</span>
            </div>
            <button
              aria-label={t("Редактировать профиль", "Профилди өзгөртүү")}
              disabled={!account.ready || !online}
              onClick={() => {
                update(account.data);
                go("edit");
              }}
            >
              <Pencil size={19} />
            </button>
          </div>
          <div className="pfContacts">
            <div>
              <Mail />
              {account.data.contact_email ||
                t("Почта не указана", "Почта көрсөтүлгөн жок")}
            </div>
            <div>
              <Phone />
              {account.data.phone ||
                t("Телефон не указан", "Телефон көрсөтүлгөн жок")}
            </div>
          </div>
        </div>
        {account.failed && online && (
          <div className="pfError" role="alert">
            {t(
              "Профиль не загружен. Проверьте установку profile.sql.",
              "Профиль жүктөлгөн жок. profile.sql файлын текшериңиз.",
            )}
            <button onClick={account.retry}>
              {t("Повторить", "Кайталоо")}
            </button>
          </div>
        )}
        <h3>{t("Моя история", "Менин таржымалым")}</h3>
        <div className="pfGroup">
          {(["reports", "witness"] as const).map((k) => (
            <button key={k} onClick={() => go(k)}>
              {k === "reports" ? <ClipboardList /> : <MessageSquare />}
              {titles[k]}
              <span>
                {stale
                  ? "—"
                  : k === "reports"
                    ? reports.length
                    : witness.length}
              </span>
              <ChevronRight />
            </button>
          ))}
        </div>
        <h3>{t("Настройки", "Жөндөөлөр")}</h3>
        <div className="pfGroup">
          <button onClick={language}>
            <Languages />
            {t("Язык", "Тил")}
            <span>{t("Русский", "Кыргызча")}</span>
            <ChevronRight />
          </button>
          <button onClick={() => go("password")}>
            <KeyRound />
            {titles.password}
            <ChevronRight />
          </button>
          <button onClick={() => go("logout")}>
            <LogOut />
            {titles.logout}
            <ChevronRight />
          </button>
        </div>
        <button className="pfDanger" onClick={() => go("delete")}>
          <Trash2 size={17} />
          {titles.delete}
        </button>
      </section>
    );
  return (
    <section className="pf">
      <button className="pfBack" disabled={busy} onClick={() => go("profile")}>
        <ChevronLeft />
        {titles.profile}
      </button>
      <h2>{titles[page]}</h2>
      {page === "reports" || page === "witness" ? (
        <>
          {stale && (
            <p>
              {t("Список может быть устаревшим.", "Тизме эски болушу мүмкүн.")}
            </p>
          )}
          {!history.length && !stale && (
            <p>{t("Здесь пока нет записей.", "Азырынча маалымат жок.")}</p>
          )}
          {history.map((row) => (
            <button className="pfRecord" key={row.id} onClick={() => open(row)}>
              <strong>{row.name}</strong>
              <small>
                №{row.id.slice(0, 8)} ·{" "}
                {row.created_at &&
                  new Date(row.created_at).toLocaleDateString("ru-RU")}
              </small>
              <em data-status={row.status}>
                {page === "reports" ? statuses[row.status] : verdict(row, t)}
              </em>
              <ChevronRight />
            </button>
          ))}
          <button className="link" disabled={!online} onClick={refresh}>
            {t("Обновить", "Жаңылоо")}
          </button>
        </>
      ) : (
        <form key={page} onSubmit={submit}>
          <fieldset disabled={busy}>
            {page === "edit" ? (
              <>
                <div className="pfPicture">
                  {avatar(form)}
                  <label>
                    <Camera />
                    {t("Выбрать фото", "Сүрөт тандоо")}
                    <input
                      type="file"
                      accept="image/jpeg,image/webp,image/png"
                      onChange={(e) => {
                        void file(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {form.avatar && (
                    <button
                      type="button"
                      onClick={() => update({ ...form, avatar: "" })}
                    >
                      {t("Убрать фото", "Сүрөттү алып салуу")}
                    </button>
                  )}
                </div>
                <label>
                  {t("Имя и фамилия", "Аты-жөнү")}
                  <input
                    required
                    autoComplete="name"
                    maxLength={90}
                    value={form.full_name}
                    onChange={(e) =>
                      update({ ...form, full_name: e.target.value })
                    }
                  />
                </label>
                <label>
                  {t("Контактный телефон", "Байланыш телефону")}
                  <input
                    type="tel"
                    autoComplete="tel"
                    maxLength={24}
                    placeholder="+996 000 000 000"
                    value={form.phone}
                    onChange={(e) => update({ ...form, phone: e.target.value })}
                  />
                </label>
                <label>
                  {t("Контактная почта", "Байланыш почтасы")}
                  <input
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    value={form.contact_email}
                    onChange={(e) =>
                      update({ ...form, contact_email: e.target.value })
                    }
                  />
                </label>
                <p className="pfInfo">
                  {t(
                    "Контакты можно подставить в новую анкету. Данные для входа останутся прежними.",
                    "Байланыш маалыматын жаңы арызга кошсо болот. Кирүү маалыматы өзгөрбөйт.",
                  )}
                </p>
              </>
            ) : page === "logout" ? (
              <p>
                {t(
                  "Выйти на этом устройстве? Черновики и очередь останутся в браузере. Отправка продолжится после следующего входа в этот аккаунт.",
                  "Бул түзмөктөн чыгасызбы? Долбоорлор жана кезек браузерде калат. Кайра киргенде жөнөтүү уланат.",
                )}
              </p>
            ) : (
              <>
                {page === "delete" ? (
                  <p className="pfError">
                    {deletionBlock ||
                      t(
                        "Аккаунт, профиль и черновики в этом браузере будут удалены без возможности восстановления. Завершённые записи и журнал останутся у координаторов без привязки к аккаунту. Уберём имя заявителя и контакты из отдельных полей. Текст, фото и заметки сохранятся.",
                        "Аккаунт, профиль жана бул браузердеги долбоорлор биротоло өчөт. Аяктаган жазуулар менен журнал аккаунтка байланбай сакталат. Арыз ээсинин аты жана байланыш талаалары тазаланат. Текст, сүрөттөр жана эскертмелер калат.",
                      )}
                  </p>
                ) : (
                  <div className="pfInfo">
                    <ShieldCheck size={20} />
                    {t("Аккаунт", "Аккаунт")} · {user.email || user.phone}
                  </div>
                )}
                {(!deletionBlock || page === "password") && (
                  <>
                    <label>
                      {t("Текущий пароль", "Учурдагы сырсөз")}
                      <input
                        type={show ? "text" : "password"}
                        name="current"
                        required
                        autoComplete="current-password"
                      />
                    </label>
                    {page === "password" && (
                      <>
                        <label>
                          {t("Новый пароль", "Жаңы сырсөз")}
                          <input
                            type={show ? "text" : "password"}
                            name="next"
                            required
                            autoComplete="new-password"
                            minLength={8}
                            placeholder={t(
                              "Не менее 8 символов",
                              "Кеминде 8 белги",
                            )}
                          />
                        </label>
                        <label>
                          {t(
                            "Повторите новый пароль",
                            "Жаңы сырсөздү кайталаңыз",
                          )}
                          <input
                            type={show ? "text" : "password"}
                            name="repeat"
                            required
                            autoComplete="new-password"
                            minLength={8}
                          />
                        </label>
                      </>
                    )}
                    <button
                      type="button"
                      className="pfBack"
                      aria-pressed={show}
                      onClick={() => toggle(!show)}
                    >
                      {show ? <EyeOff /> : <Eye />}
                      {show
                        ? t("Скрыть пароль", "Сырсөздү жашыруу")
                        : t("Показать пароль", "Сырсөздү көрсөтүү")}
                    </button>
                    {page === "delete" && (
                      <label className="pfConfirm">
                        <input type="checkbox" required />
                        {t(
                          "Понимаю последствия и хочу удалить аккаунт",
                          "Кесепеттерин түшүнөм жана аккаунтту өчүргүм келет",
                        )}
                      </label>
                    )}
                  </>
                )}
              </>
            )}
            {error && (
              <p className="pfError" role="alert">
                {error}
              </p>
            )}
            {!online && <p>{notOnline}</p>}
            {!(page === "delete" && deletionBlock) && (
              <button
                type="submit"
                className={"cta" + (page === "delete" ? " remove" : "")}
                disabled={!online || busy}
              >
                {busy
                  ? "…"
                  : page === "edit"
                    ? t("Сохранить изменения", "Өзгөртүүлөрдү сактоо")
                    : titles[page]}
              </button>
            )}
            <button
              className="pfCancel"
              type="button"
              onClick={() => go("profile")}
            >
              {t("Отмена", "Жокко чыгаруу")}
            </button>
          </fieldset>
        </form>
      )}
    </section>
  );
}
