import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { districts, type Case } from "./data";
import boundaries from "./districts.json";
type Props = {
  offline?: boolean;
  rows: Case[];
  radius?: number;
  ky: boolean;
  district: string;
  choose: (name: string) => void;
};
const colors = ["#365575", "#4a7468", "#815e83", "#937034"];
export function MapView({
  offline,
  rows,
  ky,
  district,
  choose,
  radius,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const instance = useRef<L.Map | null>(null);
  useEffect(() => {
    const map = L.map(ref.current!, {
      zoomSnap: 0.25,
      scrollWheelZoom: false,
      attributionControl: false,
    });
    instance.current = map;
    L.control.attribution({ prefix: false }).addTo(map);
    if (!offline)
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
        maxZoom: 18,
      }).addTo(map);
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(ref.current!);
    return () => {
      observer.disconnect();
      map.remove();
      instance.current = null;
    };
  }, []);
  useEffect(() => {
    const map = instance.current!;
    const group = L.layerGroup().addTo(map);
    const target = L.latLngBounds([]);
    districts.forEach((name, i) => {
      const feature = boundaries.features.find(
        (f) => f.properties.name === name,
      )!;
      const selected = name === district,
        shown = selected || !district;
      const count = rows.filter((r) => r.district === name).length;
      const layer = L.geoJSON(feature as GeoJSON.Feature, {
        style: {
          color: selected ? "#943b29" : shown ? colors[i] : "#596978",
          weight: selected ? 3 : shown ? 1.8 : 1,
          fillColor: selected ? "#b85c4b" : colors[i],
          fillOpacity: selected ? 0.31 : shown ? 0.15 : 0.035,
          className: selected ? "district-selected" : "district-outline",
        },
      })
        .on("click", () => choose(name))
        .addTo(group);
      if (!shown) return;
      target.extend(layer.getBounds());
      if (count === 0) return;
      if (selected) layer.bringToFront();
      const [lon, lat] = feature.properties.center;
      L.marker([lat, lon], {
        title: name + " · " + count,
        icon: L.divIcon({
          html: String(count),
          className: "bubble" + (selected ? " focusBubble" : ""),
          iconSize: [48, 48],
        }),
      })
        .on("click", () => choose(name))
        .addTo(group);
    });
    const center = boundaries.features.find(
      (f) => f.properties.name === district,
    )?.properties.center;
    const point = center ? [center[1], center[0]] : null;
    if (point && radius) {
      const circle = L.circle([point[0], point[1]], {
        radius: radius * 1000,
        color: "#b52d21",
        weight: 2,
        dashArray: "6 5",
        interactive: false,
      }).addTo(group);
      map.fitBounds(circle.getBounds(), { padding: [20, 20], animate: false });
    } else
      map.fitBounds(target, {
        paddingTopLeft: [20, 20],
        paddingBottomRight: [20, 29],
        maxZoom: 14,
        animate: false,
      });
    return () => {
      group.remove();
    };
  }, [district, choose, rows, radius]);
  return (
    <>
      <div className="districtMap" ref={ref} />
      <div className="districtSummary" aria-live="polite">
        <b>{district || (ky ? "Бардык райондор" : "Все районы")}</b>
        <span>
          {ky ? "Издөөдө" : "Активных поисков"} ·{" "}
          {rows.filter((r) => !district || r.district === district).length}
        </span>
      </div>
      {districts.map((name, i) => (
        <button
          key={name}
          aria-pressed={district === name}
          className="row districtRow"
          onClick={() => choose(district === name ? "" : name)}
        >
          <i
            style={{ background: district === name ? "#943b29" : colors[i] }}
          />
          {name}
          <b>{rows.filter((r) => r.district === name).length}</b>
        </button>
      ))}
      <p>
        {ky
          ? "Сандар активдүү издөөлөрдү көрсөтөт. Радиус райондун шарттуу борборунан эсептелет. Так дарек көрсөтүлбөйт."
          : "Цифры показывают число активных поисков. Радиус отсчитывается от условного центра района. Точное место исчезновения на карте не отмечено."}
      </p>
    </>
  );
}
