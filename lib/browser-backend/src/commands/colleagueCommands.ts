import { exec, query, queryOne, saveDb } from "../db";
import type { Colleague, SaveColleagueInput } from "./types";

type ColleagueRow = Omit<Colleague, "verified"> & { verified: number };

const toColleague = (row: ColleagueRow): Colleague => ({ ...row, verified: row.verified === 1 });

export function list_colleagues(): Colleague[] {
  return query<ColleagueRow>("SELECT * FROM colleagues ORDER BY display_name COLLATE NOCASE, id").map(toColleague);
}

/** Adds a colleague, or replaces every field of the one with this `id`. */
export async function save_colleague(args: { input: SaveColleagueInput }): Promise<Colleague> {
  const { id, display_name, public_key, own_key, verified, invite } = args.input;
  const values = [display_name, public_key, own_key, verified ? 1 : 0, invite];
  if (id === undefined) {
    exec("INSERT INTO colleagues (display_name, public_key, own_key, verified, invite) VALUES (?, ?, ?, ?, ?)", values);
  } else {
    exec("UPDATE colleagues SET display_name = ?, public_key = ?, own_key = ?, verified = ?, invite = ? WHERE id = ?", [
      ...values,
      id,
    ]);
  }
  const row = queryOne<ColleagueRow>(
    id === undefined
      ? "SELECT * FROM colleagues WHERE id = last_insert_rowid()"
      : "SELECT * FROM colleagues WHERE id = ?",
    id === undefined ? [] : [id],
  );
  if (!row) throw new Error("Colleague not found");
  await saveDb();
  return toColleague(row);
}

export async function delete_colleague(args: { id: number }): Promise<void> {
  exec("DELETE FROM colleagues WHERE id = ?", [args.id]);
  await saveDb();
}
