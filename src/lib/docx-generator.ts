import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";
import {
  AppSettings,
  Indicator,
  PeriodKey,
  SignatureAlign,
  TteMode,
} from "@/types/sdgs";
import {
  calculateRealisasiResult,
  formatComponentValue,
  formatPeriodLabel,
  formatTanggalIndonesia,
} from "@/lib/calculations";

interface LoadedKopImage {
  data: Uint8Array;
  type: "png" | "jpg";
  width: number;
  height: number;
}

async function loadKopImage(kopUrl: string): Promise<LoadedKopImage | null> {
  try {
    const res = await fetch(kopUrl);
    const blob = await res.blob();
    const buf = await blob.arrayBuffer();
    const data = new Uint8Array(buf);
    const type: "png" | "jpg" =
      blob.type.includes("jpeg") || blob.type.includes("jpg") ? "jpg" : "png";

    const dims = await new Promise<{ width: number; height: number }>(
      (resolve) => {
        const img = new Image();
        img.onload = () => {
          const targetWidth = 610;
          const ratio =
            img.naturalHeight > 0 && img.naturalWidth > 0
              ? img.naturalHeight / img.naturalWidth
              : 0.145;
          resolve({
            width: targetWidth,
            height: Math.round(targetWidth * ratio),
          });
        };
        img.onerror = () => resolve({ width: 610, height: 88 });
        img.src = kopUrl;
      }
    );

    return { data, type, width: dims.width, height: dims.height };
  } catch {
    return null;
  }
}

const SOLID_BORDER = {
  style: BorderStyle.SINGLE,
  size: 6,
  color: "000000",
};

const ALL_BORDERS = {
  top: SOLID_BORDER,
  bottom: SOLID_BORDER,
  left: SOLID_BORDER,
  right: SOLID_BORDER,
};

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
};

const CELL_MARGIN = {
  top: 80,
  bottom: 80,
  left: 110,
  right: 110,
};

function buildIndicatorChildren(
  indicator: Indicator,
  periodKey: PeriodKey,
  settings: AppSettings,
  kop: LoadedKopImage | null,
  tteMode: TteMode,
  sigAlign: SignatureAlign,
  tanggalSurat: string,
  pageBreakBefore: boolean
): (Paragraph | Table)[] {
  const children: (Paragraph | Table)[] = [];
  const real = indicator.realisasi[periodKey];
  const calc = calculateRealisasiResult(indicator.satuan, real);
  const hasComponents = indicator.satuan !== "Ada/Tidak Ada";

  const pembilangText =
    real?.pembilang !== null && real?.pembilang !== undefined
      ? formatComponentValue(indicator.satuan, real.pembilang)
      : "-";
  const penyebutText =
    real?.penyebut !== null && real?.penyebut !== undefined
      ? formatComponentValue("Orang", real.penyebut)
      : "-";

  if (kop) {
    children.push(
      new Paragraph({
        pageBreakBefore,
        spacing: { after: 180 },
        children: [
          new ImageRun({
            type: kop.type,
            data: kop.data,
            transformation: {
              width: kop.width,
              height: kop.height,
            },
          }),
        ],
      })
    );
  } else {
    children.push(
      new Paragraph({
        pageBreakBefore,
        alignment: AlignmentType.CENTER,
        spacing: { after: 180 },
        children: [
          new TextRun({
            text: settings.instansi.toUpperCase(),
            bold: true,
            size: 26,
            font: "Arial",
          }),
        ],
      })
    );
  }

  children.push(
    new Paragraph({
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: `${indicator.kode} ${indicator.indikatorKota}`,
          size: 21,
          font: "Arial",
        }),
      ],
    })
  );

  const headerTexts = [
    "Kode",
    "Indikator Kota",
    "Definisi Operasional",
    "Satuan",
    `Realisasi/Capaian\n${formatPeriodLabel(periodKey)}`,
  ];
  const colWidths = [9, 24, 31, 13, 23];

  const headerRow = new TableRow({
    tableHeader: true,
    children: headerTexts.map((txt, idx) => {
      const lines = txt.split("\n");
      return new TableCell({
        width: { size: colWidths[idx], type: WidthType.PERCENTAGE },
        shading: { fill: "0F2958", type: ShadingType.CLEAR, color: "auto" },
        verticalAlign: VerticalAlign.CENTER,
        margins: CELL_MARGIN,
        borders: ALL_BORDERS,
        children: lines.map(
          (line) =>
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: line,
                  bold: true,
                  color: "FFFFFF",
                  size: 18,
                  font: "Arial",
                }),
              ],
            })
        ),
      });
    }),
  });

  const mainRow = new TableRow({
    children: [
      new TableCell({
        width: { size: 9, type: WidthType.PERCENTAGE },
        rowSpan: hasComponents ? 3 : 1,
        verticalAlign: VerticalAlign.CENTER,
        margins: CELL_MARGIN,
        borders: ALL_BORDERS,
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({ text: indicator.kode, size: 18, font: "Arial" }),
            ],
          }),
        ],
      }),
      new TableCell({
        width: { size: 24, type: WidthType.PERCENTAGE },
        verticalAlign: VerticalAlign.CENTER,
        margins: CELL_MARGIN,
        borders: ALL_BORDERS,
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: indicator.indikatorKota,
                size: 18,
                font: "Arial",
              }),
            ],
          }),
          ...(indicator.scopeTag
            ? [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: indicator.scopeTag,
                      size: 18,
                      font: "Arial",
                    }),
                  ],
                }),
              ]
            : []),
        ],
      }),
      new TableCell({
        width: { size: 31, type: WidthType.PERCENTAGE },
        verticalAlign: VerticalAlign.CENTER,
        margins: CELL_MARGIN,
        borders: ALL_BORDERS,
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: indicator.definisiOperasional,
                size: 18,
                font: "Arial",
              }),
            ],
          }),
        ],
      }),
      new TableCell({
        width: { size: 13, type: WidthType.PERCENTAGE },
        verticalAlign: VerticalAlign.CENTER,
        margins: CELL_MARGIN,
        borders: ALL_BORDERS,
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({ text: indicator.satuan, size: 18, font: "Arial" }),
            ],
          }),
        ],
      }),
      new TableCell({
        width: { size: 23, type: WidthType.PERCENTAGE },
        verticalAlign: VerticalAlign.CENTER,
        margins: CELL_MARGIN,
        borders: ALL_BORDERS,
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: calc.formatted,
                bold: true,
                size: 18,
                font: "Arial",
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const rows: TableRow[] = [headerRow, mainRow];

  if (hasComponents) {
    const makeYellowRow = (label: string, defText: string, valText: string) =>
      new TableRow({
        children: [
          new TableCell({
            width: { size: 24, type: WidthType.PERCENTAGE },
            shading: { fill: "FCD269", type: ShadingType.CLEAR, color: "auto" },
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGIN,
            borders: ALL_BORDERS,
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: label,
                    bold: true,
                    size: 18,
                    font: "Arial",
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 31, type: WidthType.PERCENTAGE },
            shading: { fill: "FCD269", type: ShadingType.CLEAR, color: "auto" },
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGIN,
            borders: ALL_BORDERS,
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: defText, size: 18, font: "Arial" }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 13, type: WidthType.PERCENTAGE },
            shading: { fill: "FCD269", type: ShadingType.CLEAR, color: "auto" },
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGIN,
            borders: ALL_BORDERS,
            children: [new Paragraph({ text: "" })],
          }),
          new TableCell({
            width: { size: 23, type: WidthType.PERCENTAGE },
            shading: { fill: "FCD269", type: ShadingType.CLEAR, color: "auto" },
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGIN,
            borders: ALL_BORDERS,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: valText, size: 18, font: "Arial" }),
                ],
              }),
            ],
          }),
        ],
      });

    rows.push(
      makeYellowRow("Pembilang:", indicator.defPembilang ?? "-", pembilangText),
      makeYellowRow("Penyebut:", indicator.defPenyebut ?? "-", penyebutText)
    );
  }

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows,
    })
  );

  // Sumber Data
  children.push(
    new Paragraph({
      spacing: { before: 160, after: 360 },
      children: [
        new TextRun({
          text: settings.sumberDataText,
          size: 19,
          font: "Arial",
        }),
      ],
    })
  );

  // Signature block alignment
  const sigTextAlign =
    sigAlign === "right-center" ? AlignmentType.CENTER : AlignmentType.LEFT;

  const jabatanParagraphs = settings.jabatanPenandatangan
    .split("\n")
    .map(
      (line) =>
        new Paragraph({
          alignment: sigTextAlign,
          children: [new TextRun({ text: line, size: 19, font: "Arial" })],
        })
    );

  const tteMiddleParagraphs: Paragraph[] =
    tteMode === "srikandi"
      ? [
          new Paragraph({
            alignment: sigTextAlign,
            spacing: { before: 420, after: 420 },
            children: [
              new TextRun({
                text: "${ttd_pengirim}",
                size: 19,
                font: "Arial",
              }),
            ],
          }),
        ]
      : tteMode === "preview_qr"
      ? [
          new Paragraph({
            alignment: sigTextAlign,
            spacing: { before: 420, after: 420 },
            children: [
              new TextRun({
                text: "[QR Tanda Tangan Elektronik BSrE]",
                size: 18,
                color: "475569",
                font: "Arial",
              }),
            ],
          }),
        ]
      : [
          new Paragraph({
            spacing: { before: 520, after: 520 },
            children: [new TextRun({ text: "" })],
          }),
        ];

  const sigChildren: Paragraph[] = [
    new Paragraph({
      alignment: sigTextAlign,
      children: [
        new TextRun({
          text: `${settings.kota}, ${formatTanggalIndonesia(tanggalSurat)}`,
          size: 19,
          font: "Arial",
        }),
      ],
    }),
    ...jabatanParagraphs,
    ...tteMiddleParagraphs,
    new Paragraph({
      alignment: sigTextAlign,
      children: [
        new TextRun({
          text: settings.namaPenandatangan,
          bold: true,
          underline: {},
          size: 19,
          font: "Arial",
        }),
      ],
    }),
    new Paragraph({
      alignment: sigTextAlign,
      children: [
        new TextRun({
          text: `NIP. ${settings.nipPenandatangan}`,
          size: 19,
          font: "Arial",
        }),
      ],
    }),
  ];

  const sigCells =
    sigAlign === "left-left"
      ? [
          new TableCell({
            width: { size: 56, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: sigChildren,
          }),
          new TableCell({
            width: { size: 44, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: [new Paragraph({ text: "" })],
          }),
        ]
      : [
          new TableCell({
            width: { size: 44, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: [new Paragraph({ text: "" })],
          }),
          new TableCell({
            width: { size: 56, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: sigChildren,
          }),
        ];

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: NO_BORDERS,
      rows: [
        new TableRow({
          children: sigCells,
        }),
      ],
    })
  );

  return children;
}

async function buildAndDownloadDocx(
  indicators: Indicator[],
  periodKey: PeriodKey,
  settings: AppSettings,
  tteMode: TteMode,
  sigAlign: SignatureAlign,
  tanggalSurat: string,
  filename: string
) {
  const kopUrl = settings.kopImageDataUrl || "/images/kop-bkpsdm.png";
  const kop = await loadKopImage(kopUrl);

  const allChildren: (Paragraph | Table)[] = [];
  indicators.forEach((ind, idx) => {
    allChildren.push(
      ...buildIndicatorChildren(
        ind,
        periodKey,
        settings,
        kop,
        tteMode,
        sigAlign,
        tanggalSurat,
        idx > 0
      )
    );
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 720,
              bottom: 720,
              left: 900,
              right: 900,
            },
          },
        },
        footers:
          tteMode === "preview_qr"
            ? {
                default: new Footer({
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      children: [
                        new TextRun({
                          text: settings.bsreFooterText,
                          size: 15,
                          color: "475569",
                          font: "Arial",
                        }),
                      ],
                    }),
                  ],
                }),
              }
            : undefined,
        children: allChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function generateSingleEvidenDocx(
  indicator: Indicator,
  periodKey: PeriodKey,
  settings: AppSettings,
  tteModeOverride?: TteMode,
  tanggalSuratOverride?: string,
  signatureAlignOverride?: SignatureAlign
) {
  const safeKode = indicator.kode.replace(/[^a-zA-Z0-9._-]/g, "_");
  await buildAndDownloadDocx(
    [indicator],
    periodKey,
    settings,
    tteModeOverride ?? settings.tteMode,
    signatureAlignOverride ?? settings.signatureAlign ?? "right-center",
    tanggalSuratOverride ?? settings.tanggalSurat,
    `Eviden_SDGs_${safeKode}_${periodKey}.docx`
  );
}

export async function generateBundledEvidenDocx(
  indicators: Indicator[],
  periodKey: PeriodKey,
  settings: AppSettings,
  tteModeOverride?: TteMode,
  tanggalSuratOverride?: string,
  signatureAlignOverride?: SignatureAlign
) {
  await buildAndDownloadDocx(
    indicators,
    periodKey,
    settings,
    tteModeOverride ?? settings.tteMode,
    signatureAlignOverride ?? settings.signatureAlign ?? "right-center",
    tanggalSuratOverride ?? settings.tanggalSurat,
    `Bundel_Eviden_SDGs_${periodKey}.docx`
  );
}
