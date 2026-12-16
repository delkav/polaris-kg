import { useState, useEffect } from "react";
import { ArrowLeft, LockKeyhole, Phone, Eye, EyeOff, Mail } from "lucide-react";
import { Brand, Compass } from "./Brand";
import type { Translate } from "./questions";
import { db } from "./data";

export function Splash({ t }: { t: Translate }) {
  return (
    <div className="gate splash" role="status">
      <Compass light />
      <Brand light />
      <p>{t("Помогаем найти людей", "Адамдарды табууга жардам беребиз")}</p>
      <div className="loadingBar" />
      <small>{t("Загрузка…", "Жүктөлүүдө…")}</small>
    </div>
  );
}

type Step =
  | "welcome"
  | "login"
  | "register"
  | "verify"
  | "forgot"
  | "sent"
  | "update"
  | "expired"
  | "resend";
type Props = {
  t: Translate;
  start: Step;
  online: boolean;
  sms?: boolean;
  retry: () => void;
  exit: () => void;
  done: () => void;
  toggle: () => void;
};
export function Auth({
  start,
  t,
  online,
  sms,
  retry,
  exit,
  done,
  toggle,
}: Props) {
  const [step, S] = useState(start),
    [method, choose] = useState<"phone" | "email">(
      start === "expired" ? "email" : "phone",
    ),
    [name, N] = useState(""),
    [email, E] = useState(""),
    [number, P] = useState(""),
    [password, W] = useState(""),
    [visible, V] = useState(false),
    [otp, O] = useState(""),
    [reset, R] = useState(false),
    [error, F] = useState(""),
    [busy, B] = useState(false),
    [agreed, A] = useState(false),
    [deadline, D] = useState(0),
    [now, T] = useState(Date.now);
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  useEffect(() => {
    if (!deadline) return;
    const timer = setInterval(() => {
      T(Date.now());
      if (Date.now() >= deadline) clearInterval(timer);
    }, 500);
    return () => clearInterval(timer);
  }, [deadline]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);
  const phone = step === "verify" || (method === "phone" && sms !== false);
  const login = step === "login",
    register = step === "register",
    forgot = step === "forgot",
    update = step === "update",
    verify = step === "verify";
  const auth = db!.auth;
  const digits = number.replace(/\D/g, "").replace(/^(996|0)(?=\d{9}$)/, "");
  const mobile = "+996" + digits;
  const contact = phone ? { phone: mobile } : { email: email.trim() };
  const url = location.origin + location.pathname;
  function move(s: Step) {
    S(s);
    W("");
    V(false);
    F("");
    O("");
    A(false);
  }
  function back() {
    if (verify) move(reset ? "forgot" : "register");
    else if (register || forgot || step === "sent") move("login");
    else if (update) done();
    else if (login && start === "welcome") move("welcome");
    else exit();
  }
  function countdown() {
    const n = Date.now();
    T(n);
    D(n + 60000);
  }
  async function submit(resend = false) {
    if (!online || busy) return;
    B(true);
    F("");
    try {
      if (phone && !update && digits.length !== 9)
        throw Error(
          t("Введите 9 цифр после +996.", "+996дан кийин 9 сан жазыңыз."),
        );
      if (mailScreen || step === "sent") {
        if (!resend || seconds > 0 || (reset && step === "sent")) return;
        const { error } = await auth.resend({
          type: "signup",
          email: email.trim(),
          options: { emailRedirectTo: url },
        });
        if (error) throw error;
        R(false);
        countdown();
        move("sent");
      } else if (login) {
        const { error } = await auth.signInWithPassword({
          ...contact,
          password,
        });
        if (error) throw error;
        done();
      } else if (register) {
        if (!name.trim())
          throw Error(t("Введите имя и фамилию.", "Аты-жөнүңүздү жазыңыз."));
        const { data, error } = await auth.signUp({
          ...contact,
          password,
          options: { data: { full_name: name.trim() }, emailRedirectTo: url },
        });
        if (error) throw error;
        if (data.session) {
          done();
          return;
        }
        R(false);
        countdown();
        move(phone ? "verify" : "sent");
      } else if (forgot || resend) {
        const { error } = phone
          ? resend && !reset
            ? await auth.resend({ type: "sms", phone: mobile })
            : await auth.signInWithOtp({
                phone: mobile,
                options: { shouldCreateUser: false },
              })
          : await auth.resetPasswordForEmail(email.trim(), { redirectTo: url });
        if (error) throw error;
        if (forgot) R(true);
        countdown();
        move(phone ? "verify" : "sent");
      } else if (verify) {
        const { data, error } = await auth.verifyOtp({
          phone: mobile,
          token: otp,
          type: "sms",
        });
        if (error) throw error;
        if (!data.session) throw Error(t("Войдите ещё раз.", "Кайра кириңиз."));
        if (reset) move("update");
        else done();
      } else if (update) {
        const { error } = await auth.updateUser({ password });
        if (error) throw error;
        done();
      }
    } catch (e: any) {
      V(false);
      if (login && !phone && e.code === "email_not_confirmed") {
        move("resend");
        return;
      }
      const msg = String(e.message || "");
      const key = e.code || "";
      F(
        key === "invalid_credentials" || /invalid login/i.test(msg)
          ? t(
              "Проверьте пароль и данные для входа.",
              "Сырсөздү жана кирүү маалыматын текшериңиз.",
            )
          : key === "email_not_confirmed"
            ? t(
                "Подтвердите почту по ссылке из письма.",
                "Почтаңызды каттагы шилтеме аркылуу ырастаңыз.",
              )
            : /rate_limit|too many|security purposes/i.test(key + msg)
              ? t(
                  "Слишком много попыток. Попробуйте позже.",
                  "Кийинчерээк кайталап көрүңүз.",
                )
              : /weak_password|same_password/.test(key)
                ? t(
                    "Выберите другой, более надёжный пароль.",
                    "Башка, татаалыраак сырсөз тандаңыз.",
                  )
                : /provider_disabled|sms_send_failed|unsupported phone|phone logins are disabled/i.test(
                      key + msg,
                    )
                  ? t(
                      "Вход по телефону сейчас недоступен. Используйте почту.",
                      "Телефон аркылуу кирүү жеткиликсиз. Почтаңызды колдонуңуз.",
                    )
                  : /already_exists|already registered/.test(key + msg)
                    ? t(
                        "Попробуйте войти или восстановить пароль.",
                        "Кирип же сырсөздү калыбына келтирип көрүңүз.",
                      )
                    : /fetch|network|timeout/i.test(msg)
                      ? t(
                          "Проверьте подключение к интернету.",
                          "Интернет байланышын текшериңиз.",
                        )
                      : verify
                        ? t(
                            "Проверьте код или запросите новый.",
                            "Кодду текшериңиз же жаңысын сураңыз.",
                          )
                        : !e.code && e.name === "Error"
                          ? msg
                          : t(
                              "Не удалось выполнить запрос. Проверьте данные и повторите попытку.",
                              "Маалыматты текшерип, кайталаңыз.",
                            ),
      );
    } finally {
      B(false);
    }
  }
  const mailScreen = step === "expired" || step === "resend";
  const sendAgain = t("Отправить письмо повторно", "Катты кайра жөнөтүү");
  const againLabel = seconds
    ? t("Повторить через ", "Кайталоо ") +
      new Date(seconds * 1000).toISOString().slice(14, 19)
    : sendAgain;
  const signIn = (
    <button type="button" className="plain" onClick={() => move("login")}>
      {t("Уже есть аккаунт? Войти", "Аккаунт барбы? Кирүү")}
    </button>
  );
  const lang = (
    <button type="button" className="language" onClick={toggle}>
      {t("RU / KY", "KY / RU")}
    </button>
  );
  const guest = (
    <button type="button" className="plain guest" onClick={exit}>
      {t("Продолжить без входа", "Кирбей улантуу")}
    </button>
  );
  const lock = (message: string) => (
    <div className="gateNote">
      <LockKeyhole size={17} />
      {message}
    </div>
  );
  if (mailScreen)
    return (
      <div className="gate" lang={t("ru", "ky")}>
        <div className="gateTop">
          <button type="button" disabled={busy} onClick={() => move("login")}>
            <ArrowLeft size={20} />
            {t("Ко входу", "Кирүүгө кайтуу")}
          </button>
          {lang}
        </div>
        <div className="gateSymbol">
          <Mail />
        </div>
        <h1>
          {step === "expired"
            ? t(
                "Не удалось проверить ссылку",
                "Шилтемени текшерүү мүмкүн болгон жок",
              )
            : t("Подтвердите почту", "Почтаңызды ырастаңыз")}
        </h1>
        <p>
          {step === "expired"
            ? t(
                "Возможно, срок ссылки истёк или её уже открывали. Для подтверждения регистрации запросите новое письмо.",
                "Шилтеме эскирген же мурда ачылган болушу мүмкүн. Катталууну ырастоо үчүн жаңы кат сураңыз.",
              )
            : t(
                "Для входа откройте ссылку из последнего письма о регистрации. Если письма нет, проверьте спам или запросите новое.",
                "Кирүү үчүн акыркы каттагы шилтемени ачыңыз. Спамды текшериңиз же жаңы кат сураңыз.",
              )}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(true);
          }}
        >
          <label htmlFor="resendEmail">
            {t("Почта при регистрации", "Катталган почта")}
          </label>
          <input
            type="email"
            id="resendEmail"
            value={email}
            autoComplete="email"
            onChange={(e) => E(e.target.value)}
            required
            placeholder="name@example.com"
            disabled={busy}
          />
          {error && <p role="alert">{error}</p>}
          {!online && (
            <button className="plain" type="button" onClick={retry}>
              {t("Нет сети. Повторить подключение", "Байланышты текшерүү")}
            </button>
          )}
          <button
            type="submit"
            className="solid"
            disabled={!online || busy || seconds > 0}
          >
            {busy ? "…" : againLabel}
          </button>
          <button
            type="button"
            className="plain"
            disabled={busy}
            onClick={() => move("forgot")}
          >
            {t("Забыли пароль?", "Сырсөздү унуттуңузбу?")}
          </button>
        </form>
      </div>
    );
  if (step === "welcome")
    return (
      <div className="gate welcome" lang={t("ru", "ky")}>
        <div className="gateTop">
          <a href="tel:112">
            <Phone size={16} />
            112
          </a>
          {lang}
        </div>
        <div className="appIcon">
          <Compass light />
        </div>
        <Brand />
        <h1>{t("Каждая деталь важна", "Ар бир маалымат маанилүү")}</h1>
        <p>
          {t(
            "Подайте заявку на поиск близкого человека или помогите тем, кто уже ищет.",
            "Жакыныңызды издөөгө арыз бериңиз же издеп жаткандарга жардам бериңиз.",
          )}
        </p>
        {lock(
          t(
            "Подача заявки бесплатна. Ориентировка публикуется после проверки.",
            "Арыз берүү акысыз. Маалымат текшерүүдөн кийин жарыяланат.",
          ),
        )}
        <div className="gateBottom">
          <button className="solid ruby" onClick={() => move("register")}>
            {t("Создать аккаунт", "Аккаунт түзүү")}
          </button>
          {signIn}
          {guest}
        </div>
      </div>
    );
  const heading = login
    ? t("Вход", "Кирүү")
    : register
      ? t("Создание аккаунта", "Аккаунт түзүү")
      : forgot || update
        ? t("Восстановление пароля", "Сырсөздү калыбына келтирүү")
        : t("Подтверждение", "Ырастоо");
  return (
    <div className="gate" lang={t("ru", "ky")}>
      <div className="gateTop">
        <button type="button" disabled={busy} onClick={back}>
          <ArrowLeft size={20} />
          {heading}
        </button>
        {lang}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="gateFields" inert={busy}>
          {login && <Brand />}
          {(verify || step === "sent") && (
            <div className="gateSymbol">{verify ? <Phone /> : <Mail />}</div>
          )}
          <h1>
            {login
              ? t("С возвращением", "Кайрадан кош келиңиз")
              : register
                ? t("Регистрация", "Катталуу")
                : verify
                  ? t("Введите код", "Кодду киргизиңиз")
                  : forgot
                    ? t("Забыли пароль?", "Сырсөздү унуттуңузбу?")
                    : update
                      ? t("Новый пароль", "Жаңы сырсөз")
                      : t("Проверьте почту", "Почтаңызды текшериңиз")}
          </h1>
          <p>
            {login
              ? t(
                  "Войдите, чтобы отправлять заявки и следить за поисками.",
                  "Арыз берүү жана издөөгө көз салуу үчүн кириңиз.",
                )
              : register
                ? t(
                    "Создайте аккаунт, чтобы подать заявку.",
                    "Арыз берүү үчүн аккаунт түзүңүз.",
                  )
                : verify
                  ? t("Мы отправили SMS на номер ", "SMS жөнөтүлгөн номер ") +
                    "+996 ••• ••• " +
                    digits.slice(-3)
                  : forgot
                    ? t(
                        "Укажите данные, с которыми регистрировались.",
                        "Катталган учурдагы маалыматты киргизиңиз.",
                      )
                    : update
                      ? t(
                          "Придумайте новый пароль для входа.",
                          "Кирүү үчүн жаңы сырсөз ойлоп табыңыз.",
                        )
                      : reset
                        ? t(
                            "Если аккаунт существует, вы получите ссылку для смены пароля.",
                            "Аккаунт бар болсо, сырсөздү өзгөртүү үчүн шилтеме аласыз.",
                          )
                        : t(
                            "Если потребуется подтверждение, откройте ссылку в письме и войдите.",
                            "Ырастоо талап кылынса, каттагы шилтемени ачып, кириңиз.",
                          )}
          </p>
          {step === "sent" ? (
            <>
              {error && <p role="alert">{error}</p>}
              <button
                type="button"
                className="solid"
                onClick={() => move("login")}
              >
                {t("Ко входу", "Кирүүгө кайтуу")}
              </button>
              {!reset && (
                <button
                  className="plain"
                  type="button"
                  disabled={!online || seconds > 0 || busy}
                  onClick={() => submit(true)}
                >
                  {againLabel}
                </button>
              )}
            </>
          ) : (
            <>
              {register && (
                <label>
                  {t("Имя и фамилия", "Аты-жөнү")}
                  <input
                    autoComplete="name"
                    required
                    maxLength={90}
                    value={name}
                    onChange={(e) => N(e.target.value)}
                    placeholder={t(
                      "Введите имя и фамилию",
                      "Аты-жөнүңүздү жазыңыз",
                    )}
                  />
                </label>
              )}
              {!verify && !update && (
                <>
                  <div className="gateMethod">
                    <label htmlFor="identity">
                      {phone
                        ? t("Номер телефона", "Телефон номери")
                        : t("Электронная почта", "Электрондук почта")}
                    </label>
                    {sms !== false && (
                      <button
                        type="button"
                        onClick={() => {
                          choose(phone ? "email" : "phone");
                          F("");
                          W("");
                          V(false);
                        }}
                      >
                        {phone
                          ? t("По почте", "Почта аркылуу")
                          : t("По телефону", "Телефон аркылуу")}
                      </button>
                    )}
                  </div>
                  {phone ? (
                    <div className="phoneField">
                      +996
                      <input
                        id="identity"
                        autoComplete="tel-national"
                        type="tel"
                        inputMode="tel"
                        required
                        placeholder="___  ___  ___"
                        value={number}
                        onChange={(e) =>
                          P(e.target.value.replace(/[^0-9()+ -]/g, ""))
                        }
                        maxLength={20}
                      />
                    </div>
                  ) : (
                    <input
                      id="identity"
                      type="email"
                      autoComplete={login ? "username" : "email"}
                      required
                      value={email}
                      onChange={(e) => E(e.target.value)}
                      placeholder="name@example.com"
                    />
                  )}
                </>
              )}
              {(register || login || update) && (
                <>
                  <label htmlFor="secret">{t("Пароль", "Сырсөз")}</label>
                  <div className="gatePassword">
                    <input
                      type={visible ? "text" : "password"}
                      id="secret"
                      required
                      minLength={login ? 1 : 8}
                      autoComplete={login ? "current-password" : "new-password"}
                      value={password}
                      onChange={(e) => W(e.target.value)}
                      placeholder={
                        login
                          ? t("Введите пароль", "Сырсөздү киргизиңиз")
                          : t("Не менее 8 символов", "Кеминде 8 белги")
                      }
                    />
                    <button
                      type="button"
                      aria-label={t("Показать пароль", "Сырсөздү көрсөтүү")}
                      aria-pressed={visible}
                      onClick={() => V(!visible)}
                    >
                      {visible ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                  </div>
                </>
              )}
              {login && (
                <button
                  type="button"
                  className="forgot"
                  onClick={() => move("forgot")}
                >
                  {t("Забыли пароль?", "Сырсөздү унуттуңузбу?")}
                </button>
              )}
              {register && (
                <label className="consent">
                  <input
                    type="checkbox"
                    required
                    checked={agreed}
                    onChange={(e) => A(e.target.checked)}
                  />
                  {t(
                    "Согласен на обработку имени и контактных данных для создания аккаунта в учебной версии POLARIS.",
                    "POLARIS окуу версиясында аккаунт түзүү үчүн атымды жана байланыш маалыматымды иштетүүгө макулмун.",
                  )}
                </label>
              )}
              {verify && (
                <>
                  <div className="pin">
                    <input
                      required
                      aria-label={t("Код из SMS", "SMS коду")}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      value={otp}
                      onChange={(e) =>
                        O(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                    />
                    {Array.from({ length: 6 }, (_, i) => (
                      <span
                        key={i}
                        aria-hidden="true"
                        className={i === otp.length ? "current" : ""}
                      >
                        {otp[i] || "–"}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="plain"
                    disabled={!online || seconds > 0}
                    onClick={() => submit(true)}
                  >
                    {seconds
                      ? t(
                          "Отправить код повторно через ",
                          "Кодду кайра жөнөтүү ",
                        ) + new Date(seconds * 1000).toISOString().slice(14, 19)
                      : t("Отправить код повторно", "Кодду кайра жөнөтүү")}
                  </button>
                </>
              )}
              {!online && (
                <button type="button" className="plain" onClick={retry}>
                  {t(
                    "Нет сети. Повторить подключение",
                    "Байланыш жок. Кайра туташуу",
                  )}
                </button>
              )}
              {error && <p role="alert">{error}</p>}
              <div className={register || verify ? "gateBottom" : ""}>
                <button
                  type="submit"
                  className={"solid" + (register ? " ruby" : "")}
                  disabled={!online || busy || (verify && otp.length !== 6)}
                >
                  {busy
                    ? "…"
                    : register
                      ? t("Зарегистрироваться", "Катталуу")
                      : login
                        ? t("Войти", "Кирүү")
                        : verify
                          ? t("Подтвердить", "Ырастоо")
                          : update
                            ? t("Сохранить пароль", "Сырсөздү сактоо")
                            : phone
                              ? t("Получить код", "Код алуу")
                              : t("Получить ссылку", "Шилтеме алуу")}
                </button>
                {register && signIn}
                {verify && (
                  <button type="button" className="plain" onClick={back}>
                    {t("Изменить номер телефона", "Телефон номерин өзгөртүү")}
                  </button>
                )}
                {login && (
                  <>
                    <button
                      type="button"
                      className="plain"
                      onClick={() => move("register")}
                    >
                      {t(
                        "Нет аккаунта? Зарегистрироваться",
                        "Аккаунт жокпу? Катталуу",
                      )}
                    </button>
                    {lock(
                      t(
                        "Координаторы входят в выданный им аккаунт.",
                        "Координаторлор берилген аккаунт менен киришет.",
                      ),
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </form>
    </div>
  );
}
