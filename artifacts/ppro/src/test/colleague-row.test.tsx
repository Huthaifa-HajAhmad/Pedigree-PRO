import type { Colleague } from "@workspace/api-client-react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ColleagueRow } from "@/components/colleagues/ColleagueRow";

const invite = (expiresAt: string) => JSON.stringify({ token: "t", revokeToken: "r", linkKey: "k", expiresAt });
const colleague: Colleague = {
  id: 1,
  display_name: "Bo",
  public_key: "theirs",
  own_key: "mine",
  verified: true,
  invite: null,
  created_at: "2026-12-19",
};

describe("a colleague in the list", () => {
  it.each([
    ["compared", {}, undefined, /Codes compared/],
    ["not compared", { verified: false }, undefined, /not compared yet/],
    ["connected to an old profile", { own_key: "old" }, undefined, /earlier profile/],
    ["waiting", { public_key: null, invite: invite("2999-01-01") }, "waiting", /Waiting for an answer/],
    ["past its date", { public_key: null, invite: invite("2020-01-01") }, undefined, /expired/],
    ["gone from the relay", { public_key: null, invite: invite("2999-01-01") }, "expired", /expired/],
    ["answered with junk", { public_key: null, invite: invite("2999-01-01") }, "unreadable", /could not be read/],
  ] as const)("says when it is %s", (_name, change, inviteStatus, text) => {
    render(
      <ColleagueRow
        colleague={{ ...colleague, ...change }}
        ownKey="mine"
        inviteStatus={inviteStatus}
        onCompare={() => undefined}
        onRemove={() => undefined}
      />,
    );
    expect(screen.getByTestId("colleague-row")).toHaveTextContent(text);
  });
});
