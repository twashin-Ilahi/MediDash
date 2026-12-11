"use client";
import { useEffect, useState, useRef } from "react";
import {
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  UserRound,
  Bike,
  Store,
  MapPin,
  Globe,
  Plus,
  Minus,
  Search,
  ClipboardList,
  LogOut,
  Pill,
  Check,
  Clock3,
  ShoppingBag,
  Bell,
  Printer,
} from "lucide-react";
import dynamic from "next/dynamic";
const DeliveryMap = dynamic(() => import("./map"), { ssr: false });
import Tracking from "./tracking";
import { BranchOperations, ReturnPanel } from "./operations";
import { normalizeBangladeshPhone } from "../lib/profile";
import Install from "./install";
import Coverage from "./coverage";
type Row = Record<string, any>;
const roles = [
  [
    "patient",
    "Patient",
    "রোগী",
    "Find medicine and track orders",
    "ওষুধ খুঁজুন ও অর্ডার দেখুন",
    UserRound,
  ],
  [
    "rider",
    "Delivery rider",
    "রাইডার",
    "Manage pickups and deliveries",
    "পিকআপ ও ডেলিভারি পরিচালনা করুন",
    Bike,
  ],
  [
    "admin",
    "Pharmacy & dispatch",
    "ফার্মেসি ও ডিসপ্যাচ",
    "Review prescriptions and coordinate orders",
    "প্রেসক্রিপশন ও অর্ডার পরিচালনা করুন",
    Store,
  ],
] as const;
const labels: Record<string, [string, string]> = {
  returned: ["Returned", "ফেরত দেওয়া হয়েছে"],
  review: ["Pharmacy review", "ফার্মেসি যাচাই"],
  quoted: ["Quote ready", "মূল্য প্রস্তুত"],
  confirmed: ["Finding a rider", "রাইডার খোঁজা হচ্ছে"],
  assigned: ["Rider assigned", "রাইডার নিযুক্ত"],
  picked: ["On the way", "পথে আছে"],
  delivered: ["Delivered", "পৌঁছে গেছে"],
  cancelled: ["Cancelled", "বাতিল"],
};
async function api(cmd?: string, data: Row = {}) {
  const r = await fetch(
    "/api/desk",
    cmd
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cmd, ...data }),
        }
      : { cache: "no-store" },
  );
  const v = await r.json();
  if (!r.ok) throw Error(v.error || "SERVICE");
  return v;
}
export default function Desk() {
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [tender, tenderSet] = useState(0);
  const [stockFile, SF] = useState(""),
    [stockMsg, SM] = useState(""),
    [qr, QR] = useState("");
  const [bn, B] = useState(false),
    [state, S] = useState<Row>({}),
    [gateway, G] = useState(true),
    [role, R] = useState("patient"),
    [busy, Y] = useState(false),
    [err, E] = useState(""),
    [tab, T] = useState("catalog"),
    [search, F] = useState(""),
    [cart, C] = useState<Record<string, number>>({}),
    [addr, A] = useState(""),
    [pos, P] = useState({ lat: 23.747, lng: 90.381 }),
    [located, L] = useState(false),
    [custom, U] = useState(""),
    [rx, X] = useState(""),
    [quote, Q] = useState<Row | null>(null),
    [receipt, V] = useState<Row | null>(null),
    [email, M] = useState(""),
    [pass, W] = useState(""),
    [phoneMode, PM] = useState(false),
    [otpSent, OS] = useState(false),
    [extra, EX] = useState<Record<string, string>>({}),
    [price, PR] = useState<Record<string, string>>({}),
    [cash, CA] = useState<Record<string, string>>({}),
    [authMode, AM] = useState(""),
    [area, AR] = useState("all");
  const key = useRef(""),
    lock = useRef(false),
    sessionVersion = useRef(0);
  const t = (en: string, bd: string) => (bn ? bd : en);
  const money = (n: number) =>
    "৳" +
    (n / 100).toLocaleString(bn ? "bn-BD" : "en-BD", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const st = (v: string) => labels[v]?.[bn ? 1 : 0] || v;
  async function sync() {
    const v = sessionVersion.current;
    const s = await api();
    if (v === sessionVersion.current) {
      S(s);
      if (!s.actor) G(true);
    }
    return s;
  }
  useEffect(() => {
    key.current = crypto.randomUUID();
    api()
      .then((s) => {
        S(s);
        B(localStorage.getItem("md-language") === "bn");
        G(!s.actor || location.pathname === "/");
      })
      .catch(() => E("SERVICE"));
  }, []);
  useEffect(() => {
    if (!state.actor?.role || gateway) return;
    let stop = false;
    const tick = async () => {
      try {
        if (!stop) await sync();
      } catch {
        if (!stop) E("SERVICE");
      }
    };
    const id = setInterval(tick, 3000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [state.actor?.role, gateway]);
  useEffect(() => {
    document.documentElement.lang = bn ? "bn" : "en";
  }, [bn]);
  useEffect(() => {
    if (
      !state.actor?.online ||
      state.actor.role !== "rider" ||
      state.demo ||
      gateway
    )
      return;
    let last = 0;
    const watch = navigator.geolocation.watchPosition(
      (p) => {
        if (Date.now() - last > 2900) {
          last = Date.now();
          api("position", {
            at: Math.round(p.timestamp),
            accuracy: p.coords.accuracy,
            lat: p.coords.latitude,
            lng: p.coords.longitude,
          }).catch(() => E("GPS"));
        }
      },
      () => E("GPS"),
      { enableHighAccuracy: true },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [state.actor?.role, state.actor?.online, state.demo, gateway]);
  async function act(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    Y(true);
    E("");
    try {
      await fn();
    } catch (e) {
      E(e instanceof Error ? e.message : "SERVICE");
    } finally {
      Y(false);
      lock.current = false;
    }
  }
  async function enter(r: string) {
    const signupPhone = authMode ? normalizeBangladeshPhone(mobile) : null;
    if (!state.demo && authMode && (!signupPhone || fullName.trim().length < 2))
      throw Error("PROFILE");
    let v;
    if (state.demo) v = await api("demo", { role: r });
    else {
      const { createClient } = await import("@supabase/supabase-js");
      const client = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        { auth: { persistSession: false, autoRefreshToken: false } },
      );
      if (phoneMode && !otpSent) {
        const result = await client.auth.signInWithOtp({ phone: email });
        if (result.error) throw Error("LOGIN");
        OS(true);
        return;
      }
      const result = phoneMode
        ? await client.auth.verifyOtp({
            phone: email,
            token: pass,
            type: "sms",
          })
        : authMode === "register"
          ? await client.auth.signUp({
              email,
              password: pass,
              options: {
                data: { full_name: fullName.trim(), mobile_phone: signupPhone },
              },
            })
          : await client.auth.signInWithPassword({ email, password: pass });
      if (!result.data.session) throw Error(result.error ? "LOGIN" : "EMAIL");
      v = await api("login", { token: result.data.session.access_token });
    }
    sessionVersion.current++;
    await sync();
    G(false);
    T("catalog");
    V(null);
    C({});
    Q(null);
    X("");
    U("");
    A("");
    W("");
    history.replaceState({}, "", "/app/" + v.role);
  }
  const products: Row[] = state.products || [],
    orders: Row[] = state.orders || [],
    count = Object.values(cart).reduce((a, b) => a + b, 0),
    patient = state.actor?.role === "patient",
    rider = state.actor?.role === "rider";
  function qty(id: string, d: number) {
    C((c) => ({ ...c, [id]: Math.min(99, Math.max(0, (c[id] || 0) + d)) }));
    Q(null);
  }
  function coords() {
    return new Promise<{ lat: number; lng: number }>((ok, no) =>
      navigator.geolocation.getCurrentPosition(
        (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }),
        () => no(Error("GPS")),
        { timeout: 12000, enableHighAccuracy: true },
      ),
    );
  }
  async function order() {
    if (!state.demo && !located) throw Error("GPS");
    const payload = {
      tender,
      lines: Object.entries(cart)
        .filter(([, n]) => n)
        .map(([id, qty]) => ({ id, qty })),
      custom,
      rx,
      address: addr,
      ...pos,
      key: key.current,
    };
    if (!quote) {
      Q(await api("quote", payload));
      return;
    }
    await api("create", { ...payload, quote });
    key.current = crypto.randomUUID();
    C({});
    U("");
    X("");
    Q(null);
    T("orders");
    await sync();
  }
  async function command(cmd: string, id: string, data: Row = {}) {
    await api(cmd, { id, ...data });
    await sync();
  }
  const errors: Record<string, [string, string]> = {
    PROFILE: [
      "Enter your full name and a valid Bangladeshi mobile number.",
      "পূর্ণ নাম ও বৈধ বাংলাদেশি মোবাইল নম্বর দিন।",
    ],
    LOGIN: ["Check your sign-in details.", "লগইন তথ্য যাচাই করুন।"],
    EMAIL: [
      "Check your email to verify your account.",
      "অ্যাকাউন্ট যাচাই করতে ইমেইল দেখুন।",
    ],
    GPS: ["Allow location access to continue.", "লোকেশন ব্যবহারের অনুমতি দিন।"],
    STOCK: [
      "Quantity unavailable. Update your basket.",
      "পরিমাণ পাওয়া যাচ্ছে না। ব্যাগ পরিবর্তন করুন।",
    ],
    RX: ["Attach a valid prescription file.", "বৈধ প্রেসক্রিপশন সংযুক্ত করুন।"],
    COVERAGE: [
      "This address is outside available coverage.",
      "এই ঠিকানায় সেবা নেই।",
    ],
    CHANGED: [
      "Delivery terms changed. Request a new estimate.",
      "ডেলিভারি তথ্য বদলেছে। আবার হিসাব করুন।",
    ],
    CASH: ["Enter the exact cash amount due.", "সঠিক নগদ পরিমাণ লিখুন।"],
    EXPIRED: ["This offer expired.", "অফারের মেয়াদ শেষ।"],
    TAKEN: [
      "This order is already assigned or closed.",
      "অর্ডারটি ইতিমধ্যে বরাদ্দ বা বন্ধ হয়েছে।",
    ],
    INVALID: [
      "Check the address, quantities and required fields.",
      "ঠিকানা, পরিমাণ ও প্রয়োজনীয় তথ্য যাচাই করুন।",
    ],
  };
  const msg =
    errors[err]?.[bn ? 1 : 0] ||
    t(
      "The request could not be completed. Please try again.",
      "অনুরোধ সম্পন্ন হয়নি। আবার চেষ্টা করুন।",
    );
  return (
    <>
      <header className="top">
        <div className="brand">
          <span className="mark">
            <img src="/medidash-mark.svg" width={36} height={36} alt="" />
          </span>
          MediDash<span className="bd">BD</span>
        </div>
        <div className="topright">
          <Install bn={bn} />
          <span className="country">
            <MapPin size={15} />
            {t("Bangladesh", "বাংলাদেশ")}
          </span>
          <button
            className="lang"
            onClick={() => {
              localStorage.setItem("md-language", bn ? "en" : "bn");
              B(!bn);
            }}
          >
            <Globe size={15} />
            {bn ? "English" : "বাংলা"}
          </button>
          {!gateway && (
            <button
              className="icon"
              aria-label={t("Workspaces", "কর্মক্ষেত্র")}
              onClick={() => {
                G(true);
                V(null);
                history.replaceState({}, "", "/");
              }}
            >
              <LogOut size={18} />
            </button>
          )}
        </div>
      </header>
      <main>
        {err && (
          <div className="error" role="alert">
            {msg}{" "}
            <button
              onClick={() => {
                E("");
                if (err === "CHANGED") Q(null);
              }}
            >
              ×
            </button>
          </div>
        )}
        {gateway ? (
          <div className="gate">
            <div className="intro">
              <div className="eyebrow">
                <i />
                {t("WORKSPACE ACCESS", "কর্মক্ষেত্রে প্রবেশ")}
              </div>
              <h1>{t("Choose your workspace", "আপনার কর্মক্ষেত্র বেছে নিন")}</h1>
              <p>
                {t(
                  "Select a role to access your MediDash tools.",
                  "মেডিড্যাশ ব্যবহার করতে আপনার ভূমিকা বেছে নিন।",
                )}
              </p>
              <div className="roles">
                {roles.map(([id, en, bd, de, db, Icon]) => (
                  <button
                    key={id}
                    aria-pressed={role === id}
                    className={"role " + (role === id ? "selected" : "")}
                    onClick={() => R(id)}
                  >
                    <span className="tile">
                      <Icon size={22} />
                    </span>
                    <span>
                      <strong>{t(en, bd)}</strong>
                      <small>{t(de, db)}</small>
                    </span>
                    <span className="radio">{role === id && <i />}</span>
                  </button>
                ))}
              </div>
              {state.demo !== undefined && (
                <>
                  <div className="auth-tabs">
                    <button
                      aria-pressed={!authMode}
                      onClick={() => {
                        AM("");
                        OS(false);
                        W("");
                      }}
                    >
                      {t("Sign in", "সাইন ইন")}
                    </button>
                    <button
                      aria-pressed={!!authMode}
                      onClick={() => {
                        AM("register");
                        PM(false);
                        OS(false);
                        W("");
                      }}
                    >
                      {t("Sign up", "অ্যাকাউন্ট খুলুন")}
                    </button>
                  </div>
                  {state.demo && !authMode ? (
                    <p>
                      {t(
                        "Account registration and sign-in use the hosted Supabase service. Open a demo workspace below to try MediDash.",
                        "অ্যাকাউন্ট খুলতে ও সাইন ইন করতে Supabase সেবা প্রয়োজন। নিচের ডেমো কর্মক্ষেত্র ব্যবহার করুন।",
                      )}
                    </p>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void act(() => enter(role));
                      }}
                    >
                      {authMode && (
                        <>
                          <label>
                            {t("Full name", "পূর্ণ নাম")}
                            <input
                              required
                              minLength={2}
                              maxLength={100}
                              autoComplete="name"
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                            />
                          </label>
                          <label>
                            {t("Mobile number", "মোবাইল নম্বর")}
                            <input
                              required
                              type="tel"
                              autoComplete="tel"
                              placeholder="01XXXXXXXXX"
                              value={mobile}
                              onChange={(e) => setMobile(e.target.value)}
                            />
                          </label>
                        </>
                      )}
                      {!authMode && (
                        <button
                          type="button"
                          onClick={() => {
                            AM("");
                            PM(!phoneMode);
                            OS(false);
                            M("");
                            W("");
                          }}
                        >
                          {phoneMode
                            ? t("Use email", "ইমেইল ব্যবহার করুন")
                            : t("Use phone OTP", "ফোন ওটিপি ব্যবহার করুন")}
                        </button>
                      )}
                      <input
                        required
                        type={phoneMode ? "tel" : "email"}
                        autoComplete={phoneMode ? "tel" : "email"}
                        aria-label={
                          phoneMode ? t("Phone", "ফোন") : t("Email", "ইমেইল")
                        }
                        placeholder={phoneMode ? "+880…" : t("Email", "ইমেইল")}
                        value={email}
                        onChange={(e) => M(e.target.value)}
                      />
                      {(!phoneMode || otpSent) && (
                        <input
                          required
                          type={phoneMode ? "text" : "password"}
                          autoComplete={
                            phoneMode
                              ? "one-time-code"
                              : authMode
                                ? "new-password"
                                : "current-password"
                          }
                          aria-label={
                            phoneMode
                              ? t("Verification code", "যাচাইকরণ কোড")
                              : t("Password", "পাসওয়ার্ড")
                          }
                          placeholder={
                            phoneMode ? "OTP" : t("Password", "পাসওয়ার্ড")
                          }
                          value={pass}
                          onChange={(e) => W(e.target.value)}
                        />
                      )}
                      <button
                        className="primary wide"
                        disabled={busy || state.demo}
                        type="submit"
                      >
                        {phoneMode && !otpSent
                          ? t("Send code", "কোড পাঠান")
                          : authMode
                            ? t("Create account", "অ্যাকাউন্ট তৈরি করুন")
                            : t("Sign in", "সাইন ইন")}
                      </button>
                      {state.demo && (
                        <p>
                          {t(
                            "Account creation is available on the hosted service.",
                            "হোস্ট করা সেবায় অ্যাকাউন্ট তৈরি করা যায়।",
                          )}
                        </p>
                      )}
                    </form>
                  )}
                </>
              )}
              {state.demo && (
                <button
                  disabled={busy || state.demo === undefined}
                  className="primary wide"
                  onClick={() => act(() => enter(role))}
                >
                  {busy
                    ? t("Opening…", "খুলছে…")
                    : t("Open workspace", "কর্মক্ষেত্র খুলুন")}
                  <ArrowRight size={18} />
                </button>
              )}
              <small className="footnote">
                <ShieldCheck size={15} />
                {state.demo
                  ? t(
                      "Private demo workspace · sample data only",
                      "ব্যক্তিগত ডেমো · নমুনা তথ্য",
                    )
                  : t("Secure workspace access", "সুরক্ষিত প্রবেশ")}
              </small>
              {state.demo && role === "rider" && (
                <button
                  className="link"
                  onClick={() => act(() => enter("second"))}
                >
                  {t("Open alternate rider inbox", "অন্য রাইডারের ইনবক্স খুলুন")}
                </button>
              )}
              {state.actor && (
                <button
                  className="link"
                  onClick={() =>
                    act(async () => {
                      sessionVersion.current++;
                      await api("logout");
                      await sync();
                      G(true);
                      W("");
                      M("");
                      history.replaceState({}, "", "/");
                    })
                  }
                >
                  {t("Sign out", "সাইন আউট")}
                </button>
              )}
            </div>
            <Coverage bn={bn} />
          </div>
        ) : (
          <>
            <div className="workspaceHead">
              <div>
                <div className="eyebrow">
                  {state.demo
                    ? t("DEMO WORKSPACE", "ডেমো কর্মক্ষেত্র")
                    : t("WORKSPACE", "কর্মক্ষেত্র")}
                </div>
                <h1>
                  {patient
                    ? t("Patient workspace", "রোগীর কর্মক্ষেত্র")
                    : rider
                      ? t("Rider workspace", "রাইডারের কর্মক্ষেত্র")
                      : t("Pharmacy desk", "ফার্মেসি ডেস্ক")}
                </h1>
              </div>
              {patient ? (
                <details className="account">
                  <summary>{t("My account", "আমার অ্যাকাউন্ট")}</summary>
                  <dl>
                    <dt>{t("Full name", "পূর্ণ নাম")}</dt>
                    <dd>{state.actor.name}</dd>
                    <dt>{t("Mobile number", "মোবাইল নম্বর")}</dt>
                    <dd>
                      {state.actor.phone ? (
                        <bdi>{state.actor.phone}</bdi>
                      ) : (
                        t("No mobile number on file", "মোবাইল নম্বর সংরক্ষিত নেই")
                      )}
                    </dd>
                  </dl>
                </details>
              ) : (
                <span className="who">{state.actor?.name}</span>
              )}
            </div>
            {patient && (
              <nav>
                {[
                  ["catalog", t("Medicines", "ওষুধ"), Pill],
                  [
                    "basket",
                    t("Basket", "ব্যাগ") + " (" + count + ")",
                    ShoppingBag,
                  ],
                  ["orders", t("My orders", "আমার অর্ডার"), ClipboardList],
                ].map(([id, title, I]) => {
                  const Icon = I as typeof Pill;
                  return (
                    <button
                      key={String(id)}
                      className={tab === id ? "active" : ""}
                      onClick={() => {
                        T(String(id));
                        V(null);
                      }}
                    >
                      <Icon size={16} />
                      {String(title)}
                    </button>
                  );
                })}
              </nav>
            )}
            {patient && tab === "catalog" ? (
              <div className="columns">
                <section>
                  <h2>{t("Medicine catalog", "ওষুধের তালিকা")}</h2>
                  <label className="search">
                    <Search size={18} />
                    <input
                      placeholder={t(
                        "Search brand, generic or manufacturer",
                        "ব্র্যান্ড, জেনেরিক বা প্রস্তুতকারক খুঁজুন",
                      )}
                      value={search}
                      onChange={(e) => F(e.target.value)}
                    />
                  </label>
                  <div className="filters">
                    {[
                      ["all", "All", "সব"],
                      ["otc", "General", "সাধারণ"],
                      ["rx", "Prescription", "প্রেসক্রিপশন"],
                    ].map(([id, en, bd]) => (
                      <button
                        className={area === id ? "on" : ""}
                        key={id}
                        onClick={() => AR(id)}
                      >
                        {t(en, bd)}
                      </button>
                    ))}
                  </div>
                  {products
                    .filter(
                      (p) =>
                        (area === "all" || (area === "rx") === p.rx) &&
                        [p.name, p.generic, p.maker]
                          .join(" ")
                          .toLowerCase()
                          .includes(search.toLowerCase()),
                    )
                    .map((p) => (
                      <article className="product" key={p.id}>
                        <div className="tile">
                          <Pill size={19} />
                        </div>
                        <div>
                          <strong>
                            {p.name} {p.rx && <em>Rx</em>}
                          </strong>
                          <small>
                            {p.form} · {p.generic}
                          </small>
                          <small>{p.maker}</small>
                        </div>
                        <div className="right">
                          <b>{money(p.price)}</b>
                          <button onClick={() => qty(p.id, 1)}>
                            <Plus size={14} />
                            {cart[p.id] || t("Add", "যোগ")}
                          </button>
                        </div>
                      </article>
                    ))}
                  {!products.some(
                    (p) =>
                      (area === "all" || (area === "rx") === p.rx) &&
                      [p.name, p.generic, p.maker]
                        .join(" ")
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                  ) && (
                    <p>
                      {t(
                        "No matching medicines. Request an item in your basket.",
                        "মিল পাওয়া যায়নি। ব্যাগ থেকে অনুরোধ করুন।",
                      )}
                    </p>
                  )}
                </section>
                <aside className="panel">
                  <ShoppingBag />
                  <h2>{t("Order basket", "অর্ডারের ব্যাগ")}</h2>
                  <p>
                    {count} {t("selected units", "টি নির্বাচিত")}
                  </p>
                  <button className="primary" onClick={() => T("basket")}>
                    {t("Review basket", "ব্যাগ দেখুন")}
                    <ArrowRight size={16} />
                  </button>
                  <hr />
                  <h3>{t("Have a prescription?", "প্রেসক্রিপশন আছে?")}</h3>
                  <p>
                    {t(
                      "Send a copy for pharmacy review and an itemized quote.",
                      "মূল্য জানতে ফার্মেসিতে প্রেসক্রিপশন পাঠান।",
                    )}
                  </p>
                  <button onClick={() => T("basket")}>
                    {t("Attach prescription", "প্রেসক্রিপশন সংযুক্ত করুন")}
                  </button>
                </aside>
              </div>
            ) : patient && tab === "basket" ? (
              <section className="formbox">
                <h2>{t("Review your order", "অর্ডার যাচাই করুন")}</h2>
                {products
                  .filter((p) => cart[p.id])
                  .map((p) => (
                    <div className="line" key={p.id}>
                      <strong>{p.name}</strong>
                      <button aria-label="−" onClick={() => qty(p.id, -1)}>
                        <Minus size={14} />
                      </button>
                      {cart[p.id]}
                      <button aria-label="+" onClick={() => qty(p.id, 1)}>
                        <Plus size={14} />
                      </button>
                      {money(cart[p.id] * p.price)}
                    </div>
                  ))}
                <label>
                  {t("Request a medicine", "ওষুধের অনুরোধ")}
                  <input
                    value={custom}
                    placeholder={t(
                      "Name, strength, form and quantity",
                      "নাম, শক্তি, ধরন ও পরিমাণ",
                    )}
                    onChange={(e) => {
                      U(e.target.value);
                      Q(null);
                    }}
                  />
                </label>
                <label>
                  {t(
                    "Prescription · JPG, PNG, WebP or PDF, up to 10 MB",
                    "প্রেসক্রিপশন · সর্বোচ্চ ১০ এমবি",
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) => {
                      Q(null);
                      X("");
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 10485760) {
                        E("RX");
                        return;
                      }
                      const r = new FileReader();
                      r.onload = () => X(String(r.result));
                      r.readAsDataURL(f);
                    }}
                  />
                </label>
                <label>
                  {t(
                    "Delivery address and landmark",
                    "ডেলিভারি ঠিকানা ও ল্যান্ডমার্ক",
                  )}
                  <input
                    value={addr}
                    onChange={(e) => {
                      A(e.target.value);
                      Q(null);
                    }}
                    placeholder={t(
                      "House, road, area, district",
                      "বাড়ি, সড়ক, এলাকা, জেলা",
                    )}
                  />
                </label>
                <button
                  onClick={() =>
                    act(async () => {
                      P(await coords());
                      L(true);
                      Q(null);
                    })
                  }
                >
                  <MapPin size={15} />
                  {located
                    ? t("Location captured", "অবস্থান পাওয়া গেছে")
                    : state.demo
                      ? t(
                          "Dhanmondi demo pin · change",
                          "ধানমন্ডি ডেমো পিন · পরিবর্তন",
                        )
                      : t("Use my GPS location", "আমার অবস্থান ব্যবহার করুন")}
                </button>
                <DeliveryMap
                  point={pos}
                  bn={bn}
                  onPick={(p) => {
                    P(p);
                    L(true);
                    Q(null);
                  }}
                />
                <label>
                  {t("Cash change", "খুচরা টাকা")}
                  <select
                    value={tender}
                    onChange={(e) => {
                      tenderSet(Number(e.target.value));
                      Q(null);
                    }}
                  >
                    <option value={0}>{t("Exact cash", "সঠিক পরিমাণ")}</option>
                    <option value={50000}>৳500</option>
                    <option value={100000}>৳1,000</option>
                  </select>
                </label>
                {quote && (
                  <div className="summary">
                    <strong>{quote.pharmacy}</strong>
                    <p>
                      {t("Medicines", "ওষুধ")} {money(quote.subtotal)} ·{" "}
                      {t("Delivery", "ডেলিভারি")} {money(quote.fee)}
                    </p>
                    <b>
                      {quote.review
                        ? t("Pending pharmacy review", "ফার্মেসি যাচাই অপেক্ষমাণ")
                        : money(quote.subtotal + quote.fee) +
                          " · " +
                          (quote.minutes <= 15
                            ? t("10–15 min", "১০–১৫ মিনিট")
                            : quote.minutes + t(" min", " মিনিট"))}
                    </b>
                  </div>
                )}
                <button
                  className="primary wide"
                  disabled={
                    busy || (!count && !rx && !custom) || addr.trim().length < 6
                  }
                  onClick={() => act(order)}
                >
                  {quote
                    ? quote.review
                      ? t("Send for review", "যাচাইয়ের জন্য পাঠান")
                      : t("Confirm cash order", "নগদ অর্ডার নিশ্চিত করুন")
                    : t("Check price and arrival", "মূল্য ও সময় দেখুন")}
                  <ArrowRight size={16} />
                </button>
              </section>
            ) : (
              <section className="orderdesk">
                {state.actor.role === "admin" && (
                  <BranchOperations
                    bn={bn}
                    finance={state.actor.finance}
                    data={state.operations || {}}
                    run={(cmd, data) =>
                      act(async () => {
                        await api(cmd, data);
                        await sync();
                      })
                    }
                  />
                )}
                {!rider && !patient && (
                  <details className="order">
                    <summary>{t("Catalog import", "ক্যাটালগ আমদানি")}</summary>
                    <p>
                      {t(
                        "Upload reviewed partner inventory as JSON. Prices are in paisa.",
                        "যাচাইকৃত পণ্য JSON হিসেবে আপলোড করুন। মূল্য পয়সায় দিন।",
                      )}
                    </p>
                    <input
                      type="file"
                      accept=".json"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        SF("");
                        SM("");
                        if (file && file.size < 500000) file.text().then(SF);
                      }}
                    />
                    {!state.demo && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          act(async () => {
                            const r = await api("preview-feed");
                            SF(JSON.stringify(r.rows, null, 2));
                          })
                        }
                      >
                        {t("Preview approved source", "অনুমোদিত উৎস দেখুন")}
                      </button>
                    )}
                    {stockFile && (
                      <label>
                        {t("Review and edit inventory", "পণ্য যাচাই ও সম্পাদনা")}
                        <textarea
                          rows={8}
                          value={stockFile}
                          onChange={(e) => SF(e.target.value)}
                        />
                      </label>
                    )}
                    <button
                      disabled={!stockFile || busy}
                      onClick={() =>
                        act(async () => {
                          const r = await api("catalog", {
                            rows: JSON.parse(stockFile),
                          });
                          SM(String(r.imported));
                          SF("");
                          await sync();
                        })
                      }
                    >
                      {t("Publish reviewed rows", "যাচাইকৃত পণ্য প্রকাশ করুন")}
                    </button>
                    {stockMsg && (
                      <p>
                        {t("Rows published", "প্রকাশিত পণ্য")} · {stockMsg}
                      </p>
                    )}
                  </details>
                )}
                {rider && (
                  <div className="line">
                    <strong>
                      {state.actor.online
                        ? t("On duty", "ডিউটিতে আছেন")
                        : t("Off duty", "ডিউটির বাইরে")}
                    </strong>
                    <button
                      onClick={() =>
                        act(async () => {
                          await api("duty", {
                            online: !state.actor.online,
                            ...(state.demo || state.actor.online
                              ? pos
                              : await coords()),
                          });
                          await sync();
                        })
                      }
                    >
                      {state.actor.online
                        ? t("Go offline", "অফলাইন হন")
                        : t("Go online", "অনলাইন হন")}
                    </button>
                  </div>
                )}
                {rider &&
                  (state.alerts || []).map((f: Row) => (
                    <div className="offer" key={f.id}>
                      <Bell size={19} />
                      <strong>
                        {t("Pickup offer", "পিকআপ অফার")} · {f.pharmacy}
                      </strong>
                      <button
                        onClick={() => act(() => command("decline", f.id))}
                      >
                        {t("Decline", "প্রত্যাখ্যান")}
                      </button>
                      <button
                        className="primary"
                        onClick={() => act(() => command("accept", f.id))}
                      >
                        {t("Accept", "গ্রহণ")}
                      </button>
                    </div>
                  ))}
                <h2>
                  {patient
                    ? t("My orders", "আমার অর্ডার")
                    : t("Order queue", "অর্ডারের তালিকা")}
                </h2>
                {!orders.length && (
                  <div className="empty">
                    <ClipboardList />
                    <h3>{t("No orders yet", "এখনও কোনো অর্ডার নেই")}</h3>
                    <p>
                      {patient
                        ? t(
                            "Confirmed orders and receipts appear here.",
                            "নিশ্চিত অর্ডার ও রসিদ এখানে পাবেন।",
                          )
                        : t(
                            "Assigned work will appear here.",
                            "বরাদ্দ কাজ এখানে দেখা যাবে।",
                          )}
                    </p>
                  </div>
                )}
                {orders.map((o) => (
                  <article className="order" key={o.id}>
                    <div className="line">
                      <strong>MD-{o.id.slice(0, 8).toUpperCase()}</strong>
                      <span className="status">{st(o.status)}</span>
                    </div>
                    <p>
                      {o.pharmacy} · {o.address}
                    </p>
                    {o.items.map((i: Row, k: number) => (
                      <div key={k} className="item">
                        {i.name} · {i.form} × {i.qty}
                        <b>{money(i.price * i.qty)}</b>
                      </div>
                    ))}
                    {o.custom && <p>{o.custom}</p>}
                    <div className="item">
                      {t("Delivery fee", "ডেলিভারি ফি")}
                      <b>{money(o.fee)}</b>
                    </div>
                    <div className="line">
                      <strong>
                        {t("Cash due", "পরিশোধযোগ্য নগদ")}{" "}
                        {money(o.subtotal + o.fee)}
                      </strong>
                      {o.confirmed &&
                        !["cancelled", "delivered"].includes(o.status) && (
                          <small>
                            <Clock3 size={14} />{" "}
                            {t("Arrival by", "পৌঁছানোর সময়")}{" "}
                            {new Date(
                              Number(o.confirmed) + o.minutes * 60000,
                            ).toLocaleTimeString(bn ? "bn-BD" : "en-GB", {
                              timeZone: "Asia/Dhaka",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </small>
                        )}
                    </div>
                    {["assigned", "picked"].includes(o.status) && (
                      <>
                        <Tracking key={o.id} order={o} bn={bn} />
                        {rider && state.demo && (
                          <button
                            onClick={() =>
                              act(async () => {
                                await api("position", {
                                  lat: (o.lat + o.pharmacy_lat) / 2,
                                  lng: (o.lng + o.pharmacy_lng) / 2,
                                  at: Date.now(),
                                  accuracy: 5,
                                });
                              })
                            }
                          >
                            {t("Send demo GPS sample", "ডেমো অবস্থান পাঠান")}
                          </button>
                        )}
                        {rider && (
                          <a
                            href={
                              "https://www.google.com/maps/dir/?api=1&destination=" +
                              (o.status === "assigned"
                                ? [o.pharmacy_lat, o.pharmacy_lng]
                                : [o.lat, o.lng]
                              ).join(",")
                            }
                            target="_blank"
                            rel="noreferrer"
                          >
                            {t("Open navigation", "নেভিগেশন খুলুন")}
                          </a>
                        )}
                      </>
                    )}
                    {o.has_rx && !rider && (
                      <button
                        onClick={() =>
                          act(async () => {
                            const { rx } = await api("rx", { id: o.id });
                            const a = document.createElement("a");
                            a.href = rx;
                            a.download =
                              "prescription." +
                              ({
                                "application/pdf": "pdf",
                                "image/jpeg": "jpg",
                                "image/png": "png",
                                "image/webp": "webp",
                              }[rx.slice(5, rx.indexOf(";")) as string] ||
                                "bin");
                            a.click();
                          })
                        }
                      >
                        {t("Download prescription", "প্রেসক্রিপশন ডাউনলোড")}
                      </button>
                    )}
                    {!patient && !rider && o.status === "review" && (
                      <div className="controls">
                        <input
                          aria-label="Medicine"
                          placeholder={t(
                            "Quoted medicine, strength and quantity (bundle)",
                            "ওষুধ, শক্তি ও পরিমাণ (প্যাকেজ)",
                          )}
                          value={extra[o.id] || ""}
                          onChange={(e) =>
                            EX({ ...extra, [o.id]: e.target.value })
                          }
                        />
                        <input
                          type="number"
                          placeholder={t("Bundle price ৳", "প্যাকেজ মূল্য ৳")}
                          value={price[o.id] || ""}
                          onChange={(e) =>
                            PR({ ...price, [o.id]: e.target.value })
                          }
                        />
                        <button
                          onClick={() =>
                            act(() =>
                              command("review", o.id, {
                                extras: extra[o.id]
                                  ? [
                                      {
                                        name: extra[o.id],
                                        form: "",
                                        qty: 1,
                                        price: Math.round(
                                          Number(price[o.id]) * 100,
                                        ),
                                      },
                                    ]
                                  : [],
                              }),
                            )
                          }
                        >
                          {t("Approve and quote", "যাচাই করে মূল্য পাঠান")}
                        </button>
                      </div>
                    )}
                    {patient && o.status === "quoted" && (
                      <button
                        className="primary"
                        onClick={() => act(() => command("confirm", o.id))}
                      >
                        {t("Accept quote", "মূল্য গ্রহণ করুন")}
                      </button>
                    )}
                    {(patient || !rider) &&
                      ["review", "quoted", "confirmed", "assigned"].includes(
                        o.status,
                      ) && (
                        <button
                          onClick={() => act(() => command("cancel", o.id))}
                        >
                          {t("Cancel order", "অর্ডার বাতিল")}
                        </button>
                      )}
                    {rider && o.tender > 0 && (
                      <p>
                        {t("Change requested for", "খুচরা প্রয়োজন")}{" "}
                        {money(o.tender)}
                      </p>
                    )}
                    {rider && o.status === "assigned" && (
                      <button
                        className="primary"
                        onClick={() => act(() => command("pickup", o.id))}
                      >
                        {t("Confirm pickup", "পিকআপ নিশ্চিত করুন")}
                      </button>
                    )}
                    {rider && o.status === "picked" && (
                      <div className="controls">
                        <input
                          type="number"
                          value={cash[o.id] || ""}
                          onChange={(e) =>
                            CA({ ...cash, [o.id]: e.target.value })
                          }
                          placeholder={t("Cash collected ৳", "সংগৃহীত নগদ ৳")}
                        />
                        <button
                          className="primary"
                          onClick={() =>
                            act(() =>
                              command("deliver", o.id, {
                                cash: Math.round(Number(cash[o.id]) * 100),
                              }),
                            )
                          }
                        >
                          {t("Complete delivery", "ডেলিভারি সম্পন্ন করুন")}
                        </button>
                      </div>
                    )}
                    {o.recall && (
                      <p role="alert">
                        {t("Medicine recall", "ওষুধ প্রত্যাহার")} · {o.recall}
                      </p>
                    )}
                    <ReturnPanel
                      bn={bn}
                      o={o}
                      role={state.actor.role}
                      finance={state.actor.finance}
                      run={(cmd, data) =>
                        act(async () => {
                          await api(cmd, data);
                          await sync();
                        })
                      }
                    />
                    <details>
                      <summary>{t("Order support", "অর্ডার সহায়তা")}</summary>
                      {o.incident ? (
                        <>
                          <p>{t("Open support case", "চলমান সহায়তা অনুরোধ")}</p>
                          {!rider && !patient && (
                            <button
                              onClick={() =>
                                act(() => command("resolve", o.id))
                              }
                            >
                              {t("Close case", "অনুরোধ সমাপ্ত করুন")}
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          onClick={() =>
                            act(() =>
                              command("report", o.id, { reason: "help" }),
                            )
                          }
                        >
                          {t("Request assistance", "সহায়তা চান")}
                        </button>
                      )}
                    </details>
                    {!rider && !patient && o.status === "delivered" && (
                      <div>
                        {o.settled ? (
                          t("Cash received from rider", "রাইডারের নগদ গৃহীত")
                        ) : (
                          <button
                            onClick={() =>
                              act(() =>
                                command("remit", o.id, { cash: o.cash }),
                              )
                            }
                          >
                            {t("Record cash remittance", "নগদ জমা নিশ্চিত করুন")}{" "}
                            · {money(o.cash)}
                          </button>
                        )}
                      </div>
                    )}
                    {!rider && o.status === "delivered" && (
                      <button
                        onClick={() =>
                          act(async () => {
                            const r = await api("receipt", { id: o.id });
                            V(r.snapshot);
                            const code = await import("qrcode");
                            QR(
                              await code.toDataURL(
                                location.origin +
                                  "/api/desk?verify=" +
                                  r.verifier,
                              ),
                            );
                          })
                        }
                      >
                        <Printer size={15} />
                        {t("View receipt", "রসিদ দেখুন")}
                      </button>
                    )}
                  </article>
                ))}
              </section>
            )}
            {receipt && (
              <dialog open>
                <div className="line">
                  <strong>MediDash · {t("Cash receipt", "নগদ রসিদ")}</strong>
                  <button onClick={() => V(null)}>×</button>
                </div>
                <p>
                  MD-{receipt.id.slice(0, 8).toUpperCase()} · {receipt.pharmacy}
                </p>
                <p>{receipt.address}</p>
                {qr && (
                  <img
                    src={qr}
                    width="96"
                    height="96"
                    alt={t("Receipt verification", "রসিদ যাচাই")}
                  />
                )}
                {receipt.items.map((i: Row, k: number) => (
                  <p key={k}>
                    {i.name} × {i.qty} · {money(i.price * i.qty)}
                  </p>
                ))}
                <p>
                  {t("Delivery", "ডেলিভারি")} {money(receipt.fee)}
                </p>
                <h2>
                  {t("Paid", "পরিশোধিত")} {money(receipt.cash)}
                </h2>
                <button onClick={() => window.print()}>
                  {t("Print / Save PDF", "প্রিন্ট / পিডিএফ")}
                </button>
              </dialog>
            )}
          </>
        )}
      </main>
      <footer>
        <span>MediDash Bangladesh</span>
        <span>
          <ShieldCheck size={14} />
          {t("Medicine delivery workspace", "ওষুধ ডেলিভারি কর্মক্ষেত্র")}
        </span>
      </footer>
    </>
  );
}
