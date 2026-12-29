import { ELEMENT_COLOR, SIGN_ELEMENT } from "@/components/ui";
import { mdToHtml } from "@/lib/markdown";
import Wheel from "./Wheel";

type Pt = { key: string; name: string; lon: number; sign: string; sign_name: string; deg: number; deg_text: string };
type Planet = Pt & { retro: boolean; glyph: string; house: number | null };
export type Chart = {
  input: { date: string; time: string | null; time_known: boolean; place: { name: string | null }; house_system_name: string };
  utc: string;
  planets: Planet[];
  asc: Pt | null;
  mc: Pt | null;
  houses: (Pt & { n: number })[];
  aspects: { a: string; b: string; a_name: string; b_name: string; aspect: string; aspect_name: string; orb_text: string }[];
  elements: Record<string, number>;
  modalities: Record<string, number>;
  interpretation: { section: string; section_title: string; title: string; text: string }[];
  warnings: string[];
  svg: string;
};

const EL: [string, string][] = [["fire", "Огонь"], ["earth", "Земля"], ["air", "Воздух"], ["water", "Вода"]];
const MO: [string, string][] = [["cardinal", "Кардинальный"], ["fixed", "Фиксированный"], ["mutable", "Мутабельный"]];
const SECTIONS = ["angles", "planet_sign", "planet_house", "aspects"];
const glyphFont = "font-[family-name:'Noto_Sans_Symbols','Noto_Sans_Symbols_2','Segoe_UI_Symbol','Apple_Symbols','DejaVu_Sans']";
const ASPECT_COLOR: Record<string, string> = { oppoziciya: "var(--candle)", kvadrat: "var(--candle)", trigon: "var(--lapis)", sekstil: "var(--lapis)", soedinenie: "var(--ochre)" };

function SignDot({ sign }: { sign: string }) {
  const el = SIGN_ELEMENT[sign];
  return <span aria-hidden className="inline-block size-3 flex-none rounded-full" style={{ background: el ? ELEMENT_COLOR[el] : "var(--text-3)" }} />;
}

function Bars({ title, items, data, colors }: { title: string; items: [string, string][]; data: Record<string, number>; colors?: string[] }) {
  const max = Math.max(1, ...items.map(([k]) => data[k] ?? 0));
  return (
    <div>
      <h3 className="font-display text-[18px] font-medium">{title}</h3>
      <ul className="mt-4 space-y-3">
        {items.map(([k, n], i) => (
          <li key={k} className="grid grid-cols-[112px_1fr_24px] items-center gap-3 text-[15px]">
            <span className="text-ink-2">{n}</span>
            <span className="h-3 rounded-full bg-bg">
              <span className="block h-full rounded-full" style={{ width: `${((data[k] ?? 0) / max) * 100}%`, background: colors?.[i] ?? "var(--text)" }} />
            </span>
            <span className="text-right font-semibold tabular-nums">{data[k] ?? 0}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Key({ label, p, bg }: { label: string; p: Pt | null; bg: string }) {
  return (
    <div className={`rounded-3xl px-4 py-4 ${bg}`}>
      <div className="text-[14px] opacity-80">{label}</div>
      <div className="mt-1 font-display text-[19px] leading-tight font-medium sm:text-[22px]">{p ? p.sign_name : "—"}</div>
      <div className="mt-0.5 text-[14px] tabular-nums opacity-80">{p ? p.deg_text : "нужно время"}</div>
    </div>
  );
}

const h2 = "font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium";
const row = "grid items-center gap-x-3 border-b border-line py-3 text-[16px]";

export default function ChartResult({ chart }: { chart: Chart }) {
  const sun = chart.planets[0];
  const moon = chart.planets[1];
  const groups = SECTIONS.map((s) => ({ s, items: chart.interpretation.filter((i) => i.section === s) })).filter((g) => g.items.length);
  const angles = chart.asc && chart.mc ? [chart.asc, chart.mc] : [];
  return (
    <div className="rise mx-auto mt-6 max-w-[1320px] px-4 sm:px-6">
      {chart.warnings.map((w) => (
        <p key={w} className="mb-4 rounded-3xl bg-ochre px-5 py-4 text-[15px] leading-6 text-ink">
          {w}
        </p>
      ))}

      <section className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-14">
        <div className="mx-auto w-full max-w-[640px]">
          <Wheel chart={chart} />
        </div>
        <div className="space-y-8">
          <div className="grid gap-1 sm:grid-cols-3">
            <Key label="Солнце" p={sun} bg="bg-ochre text-ink" />
            <Key label="Луна" p={moon} bg="bg-lapis text-bg" />
            <Key label="Асцендент" p={chart.asc} bg="bg-candle text-on-accent" />
          </div>
          <div className="space-y-8 rounded-3xl bg-raised p-6">
            <Bars title="Стихии" items={EL} data={chart.elements} colors={EL.map(([k]) => ELEMENT_COLOR[k as keyof typeof ELEMENT_COLOR])} />
            <Bars title="Кресты" items={MO} data={chart.modalities} />
          </div>
          <p className="text-[15px] text-ink-2">Система домов: {chart.houses.length ? chart.input.house_system_name : "не применяется"}</p>
        </div>
      </section>

      <section className="mt-16 md:mt-20">
        <h2 className={h2}>Планеты</h2>
        <div className="mt-6 border-t-2 border-ink">
          <div className={`${row} hidden grid-cols-[minmax(0,2.2fr)_minmax(0,1.6fr)_1fr_64px] text-[14px] text-ink-3 sm:grid`}>
            <span>Планета</span>
            <span>Знак</span>
            <span>Градус</span>
            <span className="text-right">Дом</span>
          </div>
          {chart.planets.map((p) => (
            <div key={p.key} className={`${row} grid-cols-[28px_1fr_auto] sm:grid-cols-[minmax(0,2.2fr)_minmax(0,1.6fr)_1fr_64px]`}>
              <span className="flex items-center gap-3 sm:contents">
                <span className="flex items-center gap-3 font-medium text-ink sm:col-start-1">
                  <span className={`inline-block w-6 text-center text-[20px] ${glyphFont}`}>{p.glyph}&#xFE0E;</span>
                  <span className="hidden sm:inline">
                    {p.name}
                    {p.retro && <span className="ml-2 text-[14px] font-normal text-ink-3">ретроградный</span>}
                  </span>
                </span>
              </span>
              <span className="min-w-0 sm:hidden">
                <span className="block font-medium">
                  {p.name}
                  {p.retro && <span className="ml-2 text-[14px] font-normal text-ink-3">R</span>}
                </span>
                <span className="block text-[15px] text-ink-2">
                  {p.sign_name} {p.deg_text}
                </span>
              </span>
              <span className="hidden items-center gap-2 text-ink-2 sm:flex">
                <SignDot sign={p.sign} />
                {p.sign_name}
              </span>
              <span className="hidden tabular-nums text-ink-2 sm:block">{p.deg_text}</span>
              <span className="text-right tabular-nums text-ink-2">
                <span className="sm:hidden text-[13px] text-ink-3">дом </span>
                {p.house ?? "—"}
              </span>
            </div>
          ))}
          {angles.map((p) => (
            <div key={p.key} className={`${row} grid-cols-[28px_1fr_auto] sm:grid-cols-[minmax(0,2.2fr)_minmax(0,1.6fr)_1fr_64px]`}>
              <span className="text-[14px] font-semibold text-candle sm:col-start-1 sm:pl-1">{p.key === "asc" ? "ASC" : "MC"}</span>
              <span className="min-w-0 sm:hidden">
                <span className="block font-medium">{p.key === "asc" ? "Асцендент" : "MC, середина неба"}</span>
                <span className="block text-[15px] text-ink-2">
                  {p.sign_name} {p.deg_text}
                </span>
              </span>
              <span className="hidden sm:contents">
                <span className="col-start-1 row-start-1 pl-12 font-medium">{p.key === "asc" ? "Асцендент" : "MC, середина неба"}</span>
              </span>
              <span className="hidden items-center gap-2 text-ink-2 sm:flex">
                <SignDot sign={p.sign} />
                {p.sign_name}
              </span>
              <span className="hidden tabular-nums text-ink-2 sm:block">{p.deg_text}</span>
              <span className="text-right tabular-nums text-ink-2">{p.key === "asc" ? 1 : 10}</span>
            </div>
          ))}
        </div>
      </section>

      {chart.houses.length > 0 && (
        <section className="mt-16 md:mt-20">
          <h2 className={h2}>Дома</h2>
          <ul className="mt-6 grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-4">
            {chart.houses.map((h) => (
              <li key={h.n} className="rounded-2xl bg-raised px-4 py-3.5">
                <div className="flex items-center justify-between text-[14px] text-ink-3">
                  <span>{h.n} дом</span>
                  <SignDot sign={h.sign} />
                </div>
                <div className="mt-1 font-display text-[17px] font-medium">{h.sign_name}</div>
                <div className="text-[14px] tabular-nums text-ink-2">{h.deg_text}</div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-16 md:mt-20">
        <h2 className={h2}>Аспекты</h2>
        {chart.aspects.length === 0 ? (
          <p className="mt-6 text-ink-2">Крупных аспектов в пределах орбиса нет.</p>
        ) : (
          <ul className="mt-6 grid gap-x-10 border-t-2 border-ink lg:grid-cols-2">
            {chart.aspects.map((a) => (
              <li key={`${a.a}-${a.b}-${a.aspect}`} className="flex items-center gap-3 border-b border-line py-3 text-[16px]">
                <span aria-hidden className="size-3 flex-none rounded-full" style={{ background: ASPECT_COLOR[a.aspect] ?? "var(--text)" }} />
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{a.a_name}</span> <span className="text-ink-2">{a.aspect_name}</span> <span className="font-medium">{a.b_name}</span>
                </span>
                <span className="text-[15px] tabular-nums text-ink-3">{a.orb_text}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {groups.length > 0 && (
        <section className="mx-auto mt-20 max-w-[760px] pb-16">
          <h2 className={h2}>Толкование</h2>
          {groups.map((g) => (
            <div key={g.s} className="mt-12">
              <h3 className="border-b-2 border-ink pb-3 font-display text-[20px] font-medium">{g.items[0].section_title}</h3>
              {g.items.map((i) => (
                <article key={i.title} className="mt-8">
                  <h4 className="font-display text-[20px] leading-snug font-medium">{i.title}</h4>
                  <div className="prose-dream mt-3 text-[17px] leading-[1.55]" dangerouslySetInnerHTML={{ __html: mdToHtml(i.text, () => null) }} />
                </article>
              ))}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
