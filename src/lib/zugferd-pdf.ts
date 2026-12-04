import { AFRelationship, PDFDocument, PDFName, PDFRawStream, PDFStream, decodePDFRawStream } from "pdf-lib";
import { FACTURX_CONFORMANCE, FACTURX_FILE_NAME } from "./zugferd";

/**
 * Macht aus einer PDF/A-3b (von react-pdf mit `conformance="PDF/A-3b"` erzeugt) eine ZUGFeRD-/Factur-X-Rechnung:
 *  - die CII-Rechnung als eingebettete Datei `factur-x.xml` mit AFRelationship „Alternative“ und Verweis im
 *    Katalog (/AF), wie es ZUGFeRD 2.x für Deutschland vorsieht,
 *  - die XMP-Metadaten um die Factur-X-Angaben (fx:) samt PDF/A-Erweiterungsschema ergänzt.
 * Info-Wörterbuch, Dokument-ID, Schriften und Seiten bleiben unverändert.
 */

const FX_NS = "urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#";

export const facturXXmp = (conformance = FACTURX_CONFORMANCE) => `
  <rdf:Description rdf:about="" xmlns:fx="${FX_NS}">
    <fx:DocumentType>INVOICE</fx:DocumentType>
    <fx:DocumentFileName>${FACTURX_FILE_NAME}</fx:DocumentFileName>
    <fx:Version>1.0</fx:Version>
    <fx:ConformanceLevel>${conformance}</fx:ConformanceLevel>
  </rdf:Description>
  <rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#">
    <pdfaExtension:schemas>
      <rdf:Bag>
        <rdf:li rdf:parseType="Resource">
          <pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema>
          <pdfaSchema:namespaceURI>${FX_NS}</pdfaSchema:namespaceURI>
          <pdfaSchema:prefix>fx</pdfaSchema:prefix>
          <pdfaSchema:property>
            <rdf:Seq>
${[
  ["DocumentFileName", "The name of the embedded XML document"],
  ["DocumentType", "The type of the hybrid document in capital letters, e.g. INVOICE or ORDER"],
  ["Version", "The actual version of the standard applying to the embedded XML document"],
  ["ConformanceLevel", "The conformance level of the embedded XML document"],
]
  .map(
    ([name, description]) => `              <rdf:li rdf:parseType="Resource">
                <pdfaProperty:name>${name}</pdfaProperty:name>
                <pdfaProperty:valueType>Text</pdfaProperty:valueType>
                <pdfaProperty:category>external</pdfaProperty:category>
                <pdfaProperty:description>${description}</pdfaProperty:description>
              </rdf:li>`,
  )
  .join("\n")}
            </rdf:Seq>
          </pdfaSchema:property>
        </rdf:li>
      </rdf:Bag>
    </pdfaExtension:schemas>
  </rdf:Description>
`;

export async function embedFacturX(pdf: Uint8Array, xml: string, opts: { date?: Date } = {}): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdf, { updateMetadata: false });
  const metadataRef = doc.catalog.get(PDFName.of("Metadata"));
  const metadata = metadataRef ? doc.context.lookup(metadataRef) : null;
  if (!(metadata instanceof PDFStream)) throw new Error("Die PDF hat keine XMP-Metadaten. Erwartet wird eine PDF/A-3b.");
  const xmp = new TextDecoder().decode(metadata instanceof PDFRawStream ? decodePDFRawStream(metadata).decode() : metadata.getContents());
  if (!/<pdfaid:part>3<\/pdfaid:part>/.test(xmp)) throw new Error("Die PDF ist keine PDF/A-3. ZUGFeRD braucht PDF/A-3.");
  if (!xmp.includes("</rdf:RDF>")) throw new Error("XMP-Metadaten ohne rdf:RDF.");

  const date = opts.date ?? new Date();
  await doc.attach(new TextEncoder().encode(xml), FACTURX_FILE_NAME, {
    mimeType: "text/xml",
    description: "Rechnungsdaten nach EN 16931 (ZUGFeRD / Factur-X)",
    creationDate: date,
    modificationDate: date,
    afRelationship: AFRelationship.Alternative,
  });

  // PDF/A: der Metadaten-Stream bleibt unkomprimiert
  const extended = xmp.replace("</rdf:RDF>", `${facturXXmp()}</rdf:RDF>`);
  const stream = doc.context.stream(new TextEncoder().encode(extended), { Type: "Metadata", Subtype: "XML" });
  doc.catalog.set(PDFName.of("Metadata"), doc.context.register(stream));

  return doc.save({ useObjectStreams: false, updateFieldAppearances: false });
}
