import { beforeEach, describe, expect, it, vi } from "vitest";

const { DocumentMock, toBlobMock, createDocxChildrenMock, downloadBlobMock } =
  vi.hoisted(() => ({
    DocumentMock: vi.fn(function Document(options) {
      this.options = options;
    }),

    toBlobMock: vi.fn(),

    createDocxChildrenMock: vi.fn(),

    downloadBlobMock: vi.fn(),
  }));

vi.mock("docx", () => ({
  Document: DocumentMock,

  Packer: {
    toBlob: toBlobMock,
  },
}));

vi.mock("../../../services/resumeDownload/docxResumeLayout", () => ({
  createDocxChildren: createDocxChildrenMock,

  DOCX_MARGIN_BOTTOM: 792,

  DOCX_MARGIN_LEFT: 835,

  DOCX_MARGIN_RIGHT: 835,

  DOCX_MARGIN_TOP: 792,

  DOCX_PAGE_HEIGHT: 15840,

  DOCX_PAGE_WIDTH: 12240,
}));

vi.mock(
  "../../../services/resumeDownload/resumeDownloadUtils",
  async (importOriginal) => {
    const actual = await importOriginal();

    return {
      ...actual,

      downloadBlob: downloadBlobMock,
    };
  }
);

import { downloadResumeAsDocx } from "../../../services/resumeDownload/docxResumeDownload";

describe("docxResumeDownload", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    createDocxChildrenMock.mockReturnValue([
      {
        type: "paragraph",
      },
    ]);

    toBlobMock.mockResolvedValue(new Blob(["docx"]));
  });

  it("throws when the resume layout is not ready", async () => {
    await expect(
      downloadResumeAsDocx({
        exportData: null,
      })
    ).rejects.toThrow("The resume layout is not ready yet.");
  });

  it("creates DOCX children from export data", async () => {
    const exportData = {
      pageKeys: [["header"]],
    };

    await downloadResumeAsDocx({
      exportData,
    });

    expect(createDocxChildrenMock).toHaveBeenCalledWith(exportData);
  });

  it("creates a Letter-sized DOCX document", async () => {
    await downloadResumeAsDocx({
      exportData: {
        pageKeys: [["header"]],
      },
    });

    expect(DocumentMock).toHaveBeenCalledOnce();

    const documentOptions = DocumentMock.mock.calls[0][0];

    expect(documentOptions.sections[0].properties.page.size).toEqual({
      width: 12240,
      height: 15840,
    });

    expect(documentOptions.sections[0].properties.page.margin).toEqual({
      top: 792,
      bottom: 792,
      left: 835,
      right: 835,
    });
  });

  it("packs the DOCX document into a Blob", async () => {
    await downloadResumeAsDocx({
      exportData: {
        pageKeys: [["header"]],
      },
    });

    expect(toBlobMock).toHaveBeenCalledOnce();

    expect(toBlobMock.mock.calls[0][0]).toBeInstanceOf(DocumentMock);
  });

  it("downloads the generated Blob", async () => {
    const blob = new Blob(["docx"]);

    toBlobMock.mockResolvedValue(blob);

    await downloadResumeAsDocx({
      exportData: {
        pageKeys: [["header"]],
      },

      filename: "Ericka James",
    });

    expect(downloadBlobMock).toHaveBeenCalledWith(blob, "Ericka-James.docx");
  });

  it("uses Resume as the default filename", async () => {
    const blob = new Blob(["docx"]);

    toBlobMock.mockResolvedValue(blob);

    await downloadResumeAsDocx({
      exportData: {
        pageKeys: [["header"]],
      },
    });

    expect(downloadBlobMock).toHaveBeenCalledWith(blob, "Resume.docx");
  });
});
