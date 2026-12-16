import React, { useEffect, useRef } from "react";
import L from "leaflet";
import boundaries from "./districts.json";
import type { Case } from "./data";
import type { Translate } from "./questions";
import { MapPin, Navigation, LockKeyhole } from "lucide-react";
import "./witness.css";
export function bishkekNow() {
  const f = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Bishkek",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return f.format(new Date()).replace(" ", "T");
}
export function verdict(c: Case, t: Translate) {
  if (c.status === "new") return t("На проверке", "Текшерүүдө");
  return c.details?.review === "useful"
    ? t("Принято в работу", "Ишке алынды")
    : c.details?.review === "unconfirmed"
      ? t("Не подтверждено", "Ырасталган жок")
      : t("Просмотрено", "Каралды");
}
type Point = { lat: string; lng: string };
export function WitnessMap({
  details,
  choose,
  offline,
  t,
}: {
  details?: Case["details"];
  choose?: (v: Point) => void;
  offline: boolean;
  t: Translate;
}) {
  const el = useRef<HTMLDivElement>(null),
    instance = useRef<L.Map | undefined>(undefined),
    change = useRef(choose);
  change.current = choose;
  const lat = details?.lat || "",
    lng = details?.lng || "";
  const valid =
    !!lat &&
    !!lng &&
    Math.abs(Number(lat)) <= 90 &&
    Math.abs(Number(lng)) <= 180;
  const editable = !!choose;
  function select(p: L.LatLng) {
    const wrapped = p.wrap();
    change.current?.({
      lat: wrapped.lat.toFixed(5),
      lng: wrapped.lng.toFixed(5),
    });
  }
  useEffect(() => {
    if (!el.current) return;
    const map = L.map(el.current, {
      scrollWheelZoom: false,
      attributionControl: false,
      zoomControl: true,
      maxZoom: 18,
      minZoom: 3,
    });
    instance.current = map;
    map.setView(valid ? [+lat, +lng] : [42.875, 74.6], valid ? 15 : 11);
    L.control.attribution({ prefix: false }).addTo(map);
    if (!offline)
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      }).addTo(map);
    L.geoJSON(boundaries as GeoJSON.FeatureCollection, {
      interactive: false,
      style: { color: "#245985", weight: 1.5, fillOpacity: 0.06 },
    }).addTo(map);
    if (editable) map.on("click", (e) => select(e.latlng));
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(el.current);
    return () => {
      resize.disconnect();
      map.remove();
      instance.current = undefined;
    };
  }, [offline, editable]);
  useEffect(() => {
    if (!valid || !instance.current) return;
    const marker = L.circleMarker([+lat, +lng], {
      radius: 10,
      color: "#fff",
      weight: 3,
      fillColor: "#bb301b",
      fillOpacity: 1,
      interactive: false,
    }).addTo(instance.current);
    return () => {
      marker.remove();
    };
  }, [lat, lng, offline, editable]);
  if (!valid && !editable) return null;
  return (
    <section className="wPoint">
      <div
        className="wMap"
        role="region"
        aria-label={t("Место встречи", "Көргөн жер")}
        ref={el}
      />
      {editable && (
        <button
          type="button"
          onClick={() => {
            if (instance.current) select(instance.current.getCenter());
          }}
        >
          <Navigation size={17} />
          {t("Отметить центр карты", "Картанын борборун белгилөө")}
        </button>
      )}
      {valid && (
        <div className="wCoords">
          <MapPin size={16} />
          {lat}, {lng}
          {choose && (
            <button type="button" onClick={() => choose({ lat: "", lng: "" })}>
              {t("Убрать", "Алып салуу")}
            </button>
          )}
        </div>
      )}
      {offline && (
        <small>
          {t(
            "Без сети доступны только границы районов. Укажите ориентир текстом.",
            "Интернетсиз райондордун чектери гана көрүнөт. Жерди жазыңыз.",
          )}
        </small>
      )}
    </section>
  );
}
export function WitnessFields({
  a,
  set,
  t,
  offline,
}: {
  a: Case;
  set: React.Dispatch<React.SetStateAction<Case>>;
  t: Translate;
  offline: boolean;
}) {
  const [expand, toggle] = React.useState(!!a.details?.lat);
  function fields(values: Record<string, string>) {
    set((prev) => ({ ...prev, details: { ...prev.details, ...values } }));
  }
  return (
    <>
      <button
        type="button"
        className="wToggle"
        aria-expanded={expand}
        onClick={() => toggle(!expand)}
      >
        <MapPin size={19} />
        {expand
          ? t("Свернуть карту", "Картаны жабуу")
          : a.details?.lat
            ? t("Изменить точку", "Чекитти өзгөртүү")
            : t(
                "Отметить на карте · необязательно",
                "Картадан белгилөө · милдеттүү эмес",
              )}
      </button>
      {expand && (
        <>
          <small>
            {t(
              "Нажмите на место встречи. Ваше текущее положение не запрашивается.",
              "Көргөн жерди басыңыз. Азыркы ордуңуз суралбайт.",
            )}
          </small>
          <WitnessMap
            details={a.details}
            choose={fields}
            offline={offline}
            t={t}
          />
        </>
      )}
      <label>
        {t("Куда направлялся человек?", "Кайсы тарапка бараткан?")}
        <input
          maxLength={140}
          value={a.details?.direction || ""}
          onChange={(e) => fields({ direction: e.target.value })}
          placeholder={t("Например, к остановке", "Мисалы, аялдамага карай")}
        />
      </label>
    </>
  );
}
export function WitnessPrivacy({ t }: { t: Translate }) {
  return (
    <div className="wPrivacy">
      <LockKeyhole size={18} />
      <span>
        {t(
          "Сообщение увидите вы и координаторы. В общей ленте оно не появится. Используйте только вымышленные данные.",
          "Билдирүүнү сиз жана координаторлор гана көрөсүз. Ойдон чыгарылган маалыматты гана колдонуңуз.",
        )}
      </span>
    </div>
  );
}
