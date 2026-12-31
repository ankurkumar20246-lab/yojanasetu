import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../i18n/locales/en.json";
import { API_BASE_URL } from "../services/api";
import { renderApp } from "../test/utils";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function setNavigatorOnline(value: boolean): void {
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(value);
}

const PENDING_SUBMISSION = {
  id: "sub-1",
  scheme_id: "pm-kisan",
  scheme_slug: "pm-kisan",
  base_version: "1.0.0",
  proposed_yaml: "id: pm-kisan\nslug: pm-kisan\n",
  diff: "--- a/schemes/central/pm-kisan.yaml\n+++ b/schemes/central/pm-kisan.yaml\n@@ -1 +1 @@\n-old\n+new",
  status: "pending",
  submitted_by: "local-steward",
  review_note: null,
  created_at: "2026-12-31T09:00:00Z",
  reviewed_at: null,
} as const;

const VERSION_TWO = {
  id: "ver-2",
  scheme_id: "pm-kisan",
  scheme_slug: "pm-kisan",
  version_number: 2,
  yaml_content: "id: pm-kisan\nslug: pm-kisan\n",
  diff: "--- a\n+++ b\n@@ -1 +1 @@\n-old\n+new",
  submission_id: "sub-1",
  change_note: null,
  created_at: "2026-12-31T09:05:00Z",
} as const;

const VERSION_ONE = {
  ...VERSION_TWO,
  id: "ver-1",
  version_number: 1,
  diff: "--- a\n+++ b\n@@ -1 +1 @@\n-base\n+old",
  submission_id: null,
  change_note: "Initial seed",
  created_at: "2026-12-01T09:00:00Z",
} as const;

const VERSION_THREE = {
  ...VERSION_TWO,
  id: "ver-3",
  version_number: 3,
  submission_id: null,
  change_note: "Rollback to version 1",
  created_at: "2026-12-31T09:10:00Z",
} as const;

const OPEN_TASK = {
  id: "task-1",
  scheme_id: "pm-kisan",
  scheme_slug: "pm-kisan",
  source_url: "https://pmkisan.gov.in/",
  old_hash: "aaa111",
  new_hash: "bbb222",
  status: "open",
  detected_at: "2026-12-31T08:00:00Z",
  resolved_at: null,
  resolution_note: null,
} as const;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Admin rule portal (/admin)", () => {
  it("edits a scheme field, previews YAML diff, and submits for review with the token header", async () => {
    setNavigatorOnline(true);
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: unknown, init?: RequestInit): Promise<Response> => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url === `${API_BASE_URL}/api/v1/admin/preview` && method === "POST") {
        return jsonResponse(200, {
          valid: true,
          cases_checked: 6,
          diff: "--- a/schemes/central/pm-kisan.yaml\n+++ b/schemes/central/pm-kisan.yaml\n@@ -1 +1 @@\n-old\n+new",
          detail: null,
          scheme_slug: "pm-kisan",
        });
      }
      if (url === `${API_BASE_URL}/api/v1/admin/submissions` && method === "POST") {
        return jsonResponse(201, {
          submission: PENDING_SUBMISSION,
          cases_checked: 6,
        });
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderApp({ route: "/admin" });
    await user.type(screen.getByLabelText(en.admin.tokenLabel), "secret-token");

    const titleInput = screen.getByLabelText(en.admin.editor.fields.titleEn);
    await user.clear(titleInput);
    await user.type(titleInput, "PM-KISAN Updated");
    const yamlEditor = screen.getByLabelText(en.admin.editor.yamlLabel);
    expect((yamlEditor as HTMLTextAreaElement).value).toContain("PM-KISAN Updated");

    await user.click(screen.getByRole("button", { name: en.admin.editor.previewButton }));
    expect(
      await screen.findByRole("heading", { level: 3, name: en.admin.editor.previewHeading }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("Validation passed. 6 embedded test cases checked.").length,
    ).toBeGreaterThan(0);
    expect(screen.getByLabelText(en.admin.editor.diffLabel)).toHaveTextContent("--- a/schemes/central/pm-kisan.yaml");

    const previewCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith("/api/v1/admin/preview"),
    );
    expect(previewCall).toBeDefined();
    expect(new Headers(previewCall?.[1]?.headers).get("X-Admin-Token")).toBe("secret-token");
    const previewBody: unknown = JSON.parse(String(previewCall?.[1]?.body ?? "{}"));
    expect(previewBody).toMatchObject({
      proposed_yaml: expect.stringContaining("PM-KISAN Updated") as string,
    });

    await user.type(
      screen.getByLabelText(en.admin.editor.reviewNoteLabel),
      "Updated scheme title from official circular.",
    );
    await user.click(screen.getByRole("button", { name: en.admin.editor.submitButton }));

    expect(
      await screen.findByText(
        "Saved as pending submission sub-1 with 6 embedded test cases checked.",
      ),
    ).toBeInTheDocument();
    const submitCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url).endsWith("/api/v1/admin/submissions") && init?.method === "POST",
    );
    expect(submitCall).toBeDefined();
    expect(new Headers(submitCall?.[1]?.headers).get("X-Admin-Token")).toBe("secret-token");
    const submitBody: unknown = JSON.parse(String(submitCall?.[1]?.body ?? "{}"));
    expect(submitBody).toMatchObject({
      review_note: "Updated scheme title from official circular.",
    });
  });

  it("approves a pending submission and rolls back to an earlier version", async () => {
    setNavigatorOnline(true);
    const user = userEvent.setup();
    let rolledBack = false;
    const fetchMock = vi.fn(async (input: unknown, init?: RequestInit): Promise<Response> => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url === `${API_BASE_URL}/api/v1/admin/submissions` && method === "GET") {
        return jsonResponse(200, { submissions: [PENDING_SUBMISSION], total: 1 });
      }
      if (
        url === `${API_BASE_URL}/api/v1/admin/submissions/sub-1/approve` &&
        method === "POST"
      ) {
        return jsonResponse(200, {
          submission: {
            ...PENDING_SUBMISSION,
            status: "approved",
            reviewed_at: "2026-12-31T09:05:00Z",
          },
          version: VERSION_TWO,
        });
      }
      if (
        url === `${API_BASE_URL}/api/v1/admin/schemes/pm-kisan/versions` &&
        method === "GET"
      ) {
        return jsonResponse(200, {
          versions: rolledBack ? [VERSION_THREE, VERSION_TWO, VERSION_ONE] : [VERSION_TWO, VERSION_ONE],
          total: rolledBack ? 3 : 2,
        });
      }
      if (
        url === `${API_BASE_URL}/api/v1/admin/schemes/pm-kisan/rollback/1` &&
        method === "POST"
      ) {
        rolledBack = true;
        return jsonResponse(200, VERSION_THREE);
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderApp({ route: "/admin" });
    await user.type(screen.getByLabelText(en.admin.tokenLabel), "secret-token");
    await user.click(screen.getByRole("tab", { name: en.admin.tabs.review }));

    expect(await screen.findByRole("heading", { level: 3, name: "pm-kisan" })).toBeInTheDocument();
    expect(screen.getByText(en.admin.review.statusPending)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.admin.review.approve }));

    expect(
      await screen.findByText("Approved and recorded as version 2 for pm-kisan."),
    ).toBeInTheDocument();
    expect(screen.getByText(en.admin.review.statusApproved)).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).endsWith("/api/v1/admin/submissions/sub-1/approve"),
      ),
    ).toBe(true);

    await user.click(screen.getByRole("tab", { name: en.admin.tabs.versions }));
    expect(
      await screen.findByRole("heading", { level: 3, name: "Version 2" }),
    ).toBeInTheDocument();
    const rollbackButtons = await screen.findAllByRole("button", {
      name: en.admin.versions.rollback,
    });
    expect(rollbackButtons).toHaveLength(2);

    // Sorted newest first: version 2 is index 0, version 1 is index 1.
    await user.click(rollbackButtons[1] as HTMLButtonElement);

    expect(
      await screen.findByText(
        "Restored version 1 for pm-kisan and recorded a new version entry.",
      ),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { level: 3, name: "Version 3" }),
    ).toBeInTheDocument();
    const rollbackCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith("/api/v1/admin/schemes/pm-kisan/rollback/1"),
    );
    expect(rollbackCall).toBeDefined();
    expect(new Headers(rollbackCall?.[1]?.headers).get("X-Admin-Token")).toBe("secret-token");
  });

  it("runs the change monitor and resolves an open change task", async () => {
    setNavigatorOnline(true);
    const user = userEvent.setup();
    let taskOpen = true;
    const fetchMock = vi.fn(async (input: unknown, init?: RequestInit): Promise<Response> => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url === `${API_BASE_URL}/api/v1/admin/change-tasks?status=open` && method === "GET") {
        return jsonResponse(200, { tasks: taskOpen ? [OPEN_TASK] : [], total: taskOpen ? 1 : 0 });
      }
      if (url === `${API_BASE_URL}/api/v1/admin/change-monitor/run` && method === "POST") {
        return jsonResponse(200, {
          checked: 20,
          changed: 1,
          baseline_created: 0,
          tasks_created: 1,
          failures: [],
        });
      }
      if (
        url === `${API_BASE_URL}/api/v1/admin/change-tasks/task-1/resolve` &&
        method === "POST"
      ) {
        taskOpen = false;
        return jsonResponse(200, {
          ...OPEN_TASK,
          status: "resolved",
          resolved_at: "2026-12-31T09:20:00Z",
          resolution_note: "Verified against official circular and updated separately.",
        });
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    await renderApp({ route: "/admin" });
    await user.type(screen.getByLabelText(en.admin.tokenLabel), "secret-token");
    await user.click(screen.getByRole("tab", { name: en.admin.tabs.monitor }));

    expect(await screen.findByRole("heading", { level: 3, name: "pm-kisan" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: OPEN_TASK.source_url })).toHaveAttribute(
      "href",
      OPEN_TASK.source_url,
    );
    expect(screen.getByText("bbb222")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en.admin.monitor.run }));
    expect(
      (
        await screen.findAllByText(
          "Checked 20 source pages. 1 changed; 1 review tasks opened; 0 fetch failures.",
        )
      ).length,
    ).toBeGreaterThan(0);

    await user.type(
      screen.getByLabelText(en.admin.monitor.noteLabel),
      "Verified against official circular.",
    );
    await user.click(screen.getByRole("button", { name: en.admin.monitor.resolve }));

    expect(await screen.findByText("Change task updated for pm-kisan.")).toBeInTheDocument();
    expect(await screen.findByText(en.admin.monitor.empty)).toBeInTheDocument();
    const resolveCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith("/api/v1/admin/change-tasks/task-1/resolve"),
    );
    expect(resolveCall).toBeDefined();
    expect(new Headers(resolveCall?.[1]?.headers).get("X-Admin-Token")).toBe("secret-token");
    const resolveBody: unknown = JSON.parse(String(resolveCall?.[1]?.body ?? "{}"));
    expect(resolveBody).toMatchObject({
      resolution_note: "Verified against official circular.",
      dismiss: false,
    });
  });
});
