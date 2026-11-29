import "server-only";
import { Text, View } from "@react-pdf/renderer";
import type { Style } from "@react-pdf/stylesheet";
import { richText } from "@/features/documents/structure";
import type { ProposalSection } from "./proposal-model";
import { PDF_LONG_TEXT_CHARS, type RenderModel } from "./render-model";
import type { TemplateConfig } from "./types";
import { docTexts } from "@/lib/doc-i18n";

/**
 * Leistungsangebot im PDF – gleiche Gestaltung wie die Vorschau (proposal-blocks.tsx): Übersicht auf Seite 1,
 * jeder Teil auf eigener Seite, Kostenübersicht, Anmerkungen, „Nicht enthalten“.
 */

const INK = "#1f2937";
const MUTED = "#6b7280";
const HAIRLINE = "#e5e7eb";

function Rich({ text, style }: { text: string; style?: Style }) {
  return (
    <Text style={style}>
      {richText(text).map((s, i) =>
        s.bold ? (
          <Text key={i} style={{ fontWeight: 600, color: INK }}>
            {s.text}
          </Text>
        ) : (
          s.text
        ),
      )}
    </Text>
  );
}

export function PdfProposal({ m, t }: { m: RenderModel; t: TemplateConfig }) {
  const T = docTexts(m.language);
  const p = m.proposal!;
  const mono = t.fontFamily; // eine Schrift je Vorlage
  const head = { fontFamily: mono, fontWeight: 700, fontSize: 8.5, textTransform: "uppercase" as const, letterSpacing: 0.2, color: INK };
  const meta = { fontFamily: mono, fontSize: 7.5, color: MUTED };
  const amount = { fontFamily: mono, fontSize: 8.5, textAlign: "right" as const };
  const rule = { borderTopWidth: 0.7, borderTopColor: t.primaryColor };
  const BlockTitle = ({ title }: { title: string }) => (
    <Text style={{ ...head, paddingBottom: "2.5mm", borderBottomWidth: 0.7, borderBottomColor: t.primaryColor, marginBottom: "1mm" }}>{title}</Text>
  );
  const Totals = () => (
    <View>
      {p.totals.map((r, i) => (
        <View
          key={r.label}
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            paddingVertical: "2mm",
            ...(i === 0 ? rule : {}),
            ...(r.strong ? { borderBottomWidth: 1.7, borderBottomColor: INK } : {}),
            fontFamily: mono,
            fontSize: 8.5,
            fontWeight: r.strong ? 700 : 400,
            color: r.strong ? INK : MUTED,
          }}
        >
          <Text>{r.strong ? r.label.toUpperCase() : r.label}</Text>
          <Text>{r.value}</Text>
        </View>
      ))}
    </View>
  );

  const Section = ({ s }: { s: ProposalSection }) => (
    <View style={{ marginTop: "7mm" }}>
      {/* Kopf + erste Zeile zusammenhalten */}
      <View wrap={false} minPresenceAhead={50}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
          <Text style={{ ...head, flex: 1 }}>
            {s.key ? `${s.key}    ` : ""}
            {s.title}
          </Text>
          <Text style={{ ...meta, maxWidth: "75mm", textAlign: "right", marginLeft: "6mm" }}>{s.meta}</Text>
        </View>
        {s.description ? <Text style={{ marginTop: "2.5mm", fontSize: 9.5 }}>{s.description}</Text> : null}
      </View>
      <View style={{ marginTop: "3mm" }}>
        {s.lines.map((l, i) => {
          // Sehr lange Leistungsbeschreibung (siehe PDF_LONG_TEXT_CHARS): als eigener Text unter der Zeile, damit sie
          // über Seiten umbricht, statt über Fußzeile und Rand zu laufen
          const long = (l.detail?.length ?? 0) > PDF_LONG_TEXT_CHARS;
          const line = (
            <View style={{ flexDirection: "row", paddingVertical: "2mm", ...(i === 0 ? rule : { borderTopWidth: 0.5, borderTopColor: HAIRLINE }), fontSize: 9 }}>
              {s.dayLayout ? <Text style={{ width: "38mm" }}>{l.day ?? ""}</Text> : null}
              <View style={{ flex: 1, paddingRight: "4mm" }}>
                <Text>{l.text}</Text>
                {l.detail && !long ? <Text style={{ fontSize: 8, color: MUTED }}>{l.detail}</Text> : null}
              </View>
              <Text style={amount}>{l.value}</Text>
            </View>
          );
          if (long)
            return (
              <View key={i}>
                <View wrap={false}>{line}</View>
                <Text style={{ fontSize: 8, color: MUTED, marginLeft: s.dayLayout ? "38mm" : 0, marginRight: "30mm", paddingBottom: "2mm" }}>{l.detail}</Text>
                {i === s.lines.length - 1 ? (
                  <View wrap={false}>
                    <Footer s={s} />
                  </View>
                ) : null}
              </View>
            );
          // Letzte Zeile und Abschnittsfuß nie getrennt
          return i === s.lines.length - 1 ? (
            <View key={i} wrap={false}>
              {line}
              <Footer s={s} />
            </View>
          ) : (
            <View key={i} wrap={false}>
              {line}
            </View>
          );
        })}
        {s.lines.length === 0 ? <Footer s={s} /> : null}
      </View>
      {s.condition ? <Text style={{ marginTop: "2mm", fontSize: 8.5, color: INK }}>{s.condition}</Text> : null}
      {s.result ? (
        <Text style={{ marginTop: "2.5mm", fontSize: 9 }}>
          <Text style={{ fontWeight: 600 }}>{T.result}: </Text>
          {richText(s.result).map((x, i) => (x.bold ? <Text key={i} style={{ fontWeight: 600 }}>{x.text}</Text> : x.text))}
        </Text>
      ) : null}
      {s.notes.map((n, i) => (
        <Rich key={i} text={n} style={{ marginTop: "2mm", fontSize: 7.8, color: MUTED }} />
      ))}
    </View>
  );
  const Footer = ({ s }: { s: ProposalSection }) => (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: "2mm", ...rule, fontFamily: mono, fontWeight: 700, fontSize: 8.5 }}>
      <Text>{s.footer[0]}</Text>
      <Text>{s.footer[1]}</Text>
    </View>
  );

  const CostTable = ({ rows, first }: { rows: { label: string; billing: string; amount: string }[]; first: string }) => (
    <View>
      <View style={{ flexDirection: "row", paddingVertical: "2mm", ...meta }}>
        <Text style={{ flex: 1.3 }}>{first}</Text>
        <Text style={{ flex: 1 }}>{T.billing}</Text>
        <Text style={{ width: "48mm", textAlign: "right" }}>{T.amount}</Text>
      </View>
      {rows.map((r, i) => (
        <View key={i} wrap={false} style={{ flexDirection: "row", paddingVertical: "2mm", borderTopWidth: i === 0 ? 0.7 : 0.5, borderTopColor: i === 0 ? t.primaryColor : HAIRLINE, fontSize: 9 }}>
          <Text style={{ flex: 1.3, paddingRight: "3mm" }}>{r.label}</Text>
          <Text style={{ flex: 1, color: MUTED, paddingRight: "3mm" }}>{r.billing}</Text>
          <Text style={{ ...amount, width: "48mm" }}>{r.amount}</Text>
        </View>
      ))}
    </View>
  );

  return (
    <View>
      {/* ── Kopf ── */}
      <Text style={{ fontFamily: mono, fontWeight: 700, fontSize: 10, letterSpacing: 0.2 }}>{p.heading}</Text>
      {p.validUntil ? <Text style={{ ...meta, marginTop: "1mm" }}>{p.validUntil}</Text> : null}
      {p.subject ? <Text style={{ marginTop: "6mm", fontSize: 12, fontWeight: 500 }}>{p.subject}</Text> : null}
      <Text style={{ marginTop: "6mm", marginBottom: "2mm" }}>{m.salutation}</Text>
      {m.intro ? <Text>{m.intro}</Text> : null}

      {/* ── Übersicht ── */}
      <View style={{ marginTop: "8mm" }} wrap={false}>
        <BlockTitle title={T.overview} />
        {p.overview.map((o) => (
          <View key={o.key} style={{ flexDirection: "row", paddingVertical: "2.2mm", borderBottomWidth: 0.5, borderBottomColor: HAIRLINE }}>
            <Text style={{ width: "12mm", fontSize: 9 }}>{o.key}</Text>
            <View style={{ flex: 1, paddingRight: "4mm" }}>
              <Text style={{ fontSize: 9.5, fontWeight: 500 }}>{o.title}</Text>
              {o.summary ? <Text style={{ fontSize: 8, color: MUTED }}>{o.summary}</Text> : null}
              {o.period ? <Text style={meta}>{o.period}</Text> : null}
            </View>
            <View style={{ alignItems: "flex-end" }}>
              {o.amount ? <Text style={amount}>{o.amount}</Text> : null}
              {o.estimate ? <Text style={{ ...meta, textAlign: "right" }}>{o.estimate}</Text> : null}
              {o.optional ? <Text style={{ ...meta, textAlign: "right" }}>{o.optional}</Text> : null}
            </View>
          </View>
        ))}
        <Totals />
      </View>

      {p.general ? <Section s={p.general} /> : null}

      {/* ── Teile, je auf eigener Seite ── */}
      {p.parts.map((part, pi) => (
        <View key={pi} break>
          {part.key || part.title ? (
            <Text style={{ ...head, paddingBottom: "2.5mm", borderBottomWidth: 0.7, borderBottomColor: t.primaryColor }}>
              {part.key ? `${part.key}    ` : ""}
              {part.title}
            </Text>
          ) : null}
          {part.description ? <Text style={{ marginTop: "4mm", fontSize: 9.5 }}>{part.description}</Text> : null}
          {part.sections.map((s, si) => (
            <Section key={si} s={s} />
          ))}
        </View>
      ))}

      {/* ── Kostenübersicht ── */}
      <View break={p.parts.length > 0} wrap={false}>
        <BlockTitle title={T.costOverview} />
        <CostTable rows={p.costs.rows} first={T.position} />
        <Totals />
        {p.costs.extra.length ? (
          <View style={{ marginTop: "3mm" }}>
            <CostTable rows={p.costs.extra} first={T.additional} />
            {p.costs.extraTotal ? (
              <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: "2mm", ...rule, fontFamily: mono, fontWeight: 700, fontSize: 8.5 }}>
                <Text>{p.costs.extraTotal.label}</Text>
                <Text>{p.costs.extraTotal.amount}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
        {p.costs.options.length ? (
          <View style={{ marginTop: "3mm" }}>
            <CostTable rows={p.costs.options} first={T.optionsTitle} />
          </View>
        ) : null}
        {p.costs.recurring.length ? (
          <View style={{ marginTop: "3mm" }}>
            <CostTable rows={p.costs.recurring} first={T.recurringCosts} />
          </View>
        ) : null}
        {p.costs.notes.map((n, i) => (
          <Rich key={i} text={n} style={{ marginTop: "3mm", fontSize: 7.8, color: MUTED }} />
        ))}
        {m.notes.map((n) => (
          <Text key={n} style={{ marginTop: "2mm", fontSize: 7.8, color: MUTED }}>
            {n}
          </Text>
        ))}
      </View>

      {/* ── Anmerkungen ── */}
      {p.remarks.length ? (
        <View style={{ marginTop: "9mm" }}>
          <View wrap={false} minPresenceAhead={40}>
            <BlockTitle title={T.remarks} />
          </View>
          {p.remarks.map((r, i) => (
            <View key={i} wrap={false} style={{ marginTop: "3.5mm" }}>
              {r.title ? <Text style={{ ...head, fontSize: 7.5 }}>{r.title}</Text> : null}
              <Rich text={r.text} style={{ fontSize: 9 }} />
            </View>
          ))}
        </View>
      ) : null}

      {/* ── Nicht enthalten ── */}
      {p.notIncluded ? (
        <View style={{ marginTop: "9mm" }} wrap={false}>
          <BlockTitle title={T.notIncluded} />
          {p.notIncluded.intro ? <Text style={{ marginTop: "3mm", marginBottom: "2mm", fontSize: 9 }}>{p.notIncluded.intro}</Text> : null}
          {p.notIncluded.items.map((x, i) => (
            <View key={i} style={{ flexDirection: "row", fontSize: 9, paddingVertical: 1.5 }}>
              <Text style={{ width: "4mm" }}>·</Text>
              <Rich text={x} style={{ flex: 1 }} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
