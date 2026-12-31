import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { PRESETS } from "../../core/presets";
import { countTokens, getTokenizer } from "../../core/tokenizer";
import { SETTINGS_STORAGE_KEY } from "../../lib/settings";
import Playground from "../Playground";

const CASUAL_INPUT = PRESETS.find((preset) => preset.id === "casual")!.text;
const CASUAL_OUTPUT =
  "Write engaging Instagram caption for our milk coffee promo. Not too long, max 2 sentences, and include 3 hashtag options.";

beforeEach(() => {
  window.localStorage.clear();
});

describe("Playground", () => {
  it("fills the input and language badge from a preset", async () => {
    const user = userEvent.setup();
    render(<Playground />);

    await user.click(screen.getByRole("button", { name: "Casual request" }));

    expect(screen.getByLabelText("Your prompt")).toHaveValue(CASUAL_INPUT);
    expect(await screen.findByText(/Indonesian/)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Token savings" })).not.toBeInTheDocument();
  });

  it("compresses instantly and shows token savings", async () => {
    const user = userEvent.setup();
    render(<Playground />);

    await user.click(screen.getByRole("button", { name: "Casual request" }));
    expect(screen.getByLabelText("Compressed prompt")).toHaveValue("");
    await user.click(screen.getByRole("button", { name: "Compress prompt" }));

    await waitFor(() =>
      expect(screen.getByLabelText("Compressed prompt")).toHaveValue(CASUAL_OUTPUT),
    );

    const stats = await screen.findByRole("region", { name: "Token savings" });
    expect(within(stats).getByTestId("stat-badge")).toHaveTextContent(/% tokens saved/);
    const original = Number(within(stats).getByTestId("stat-original").textContent);
    const compressed = Number(within(stats).getByTestId("stat-compressed").textContent);
    expect(original).toBeGreaterThan(compressed);
  });

  it("recalculates compressed tokens when the output is edited", async () => {
    const user = userEvent.setup();
    render(<Playground />);

    await user.click(screen.getByRole("button", { name: "Casual request" }));
    await user.click(screen.getByRole("button", { name: "Compress prompt" }));
    const output = screen.getByLabelText("Compressed prompt");
    await waitFor(() => expect(output).toHaveValue(CASUAL_OUTPUT));

    await user.clear(output);
    await user.type(output, "Short.");

    const encoder = await getTokenizer("o200k_base");
    const expected = String(countTokens(encoder, "Short."));
    await waitFor(() =>
      expect(screen.getByTestId("stat-compressed")).toHaveTextContent(expected),
    );
  });

  it("marks the output out of date when the input changes", async () => {
    const user = userEvent.setup();
    render(<Playground />);

    await user.click(screen.getByRole("button", { name: "Casual request" }));
    await user.click(screen.getByRole("button", { name: "Compress prompt" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Compressed prompt")).toHaveValue(CASUAL_OUTPUT),
    );
    expect(screen.queryByText("Out of date")).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Your prompt"), " Extra.");

    expect(await screen.findByText("Out of date")).toBeInTheDocument();
  });

  it("opens AI settings when compressing in AI mode without a key", async () => {
    const user = userEvent.setup();
    render(<Playground />);

    await user.type(screen.getByLabelText("Your prompt"), "Perbaiki bug ini.");
    await user.click(screen.getByRole("radio", { name: /^AI/ }));
    await user.click(screen.getByRole("button", { name: "Compress prompt" }));

    const dialog = await screen.findByRole("dialog", { name: "AI connection" });
    expect(dialog).toBeInTheDocument();
    expect(screen.queryByText(/API key rejected/)).not.toBeInTheDocument();
  });

  it("saves AI settings in this browser", async () => {
    const user = userEvent.setup();
    render(<Playground />);

    await user.click(screen.getByRole("button", { name: "AI settings" }));
    const dialog = await screen.findByRole("dialog", { name: "AI connection" });

    await user.selectOptions(within(dialog).getByLabelText("Provider"), "openai");
    await user.type(within(dialog).getByLabelText("API key"), "sk-test-123");
    await user.click(within(dialog).getByRole("button", { name: "Save settings" }));

    await waitFor(() => expect(dialog).not.toHaveAttribute("open"));
    expect(JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY)!)).toMatchObject({
      provider: "openai",
      model: "gpt-4o-mini",
      apiKey: "sk-test-123",
    });
  });
});
