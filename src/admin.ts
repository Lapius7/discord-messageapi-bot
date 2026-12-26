import { dget, reply } from "./discord";

type Field = { name: string; value: string; inline?: boolean };
const embed = (title: string, o: { description?: string; fields?: Field[] }) => ({
  type: 4,
  data: { flags: 64, allowed_mentions: { parse: [] }, embeds: [{ title, color: 0x5865f2, timestamp: new Date().toISOString(), ...o, ...(o.description ? { description: o.description.slice(0, 4000) } : {}) }] },
});
import { internal } from "./internal";
import type { Env } from "./types";

const mb = (n: number) => (Number(n) / 1e6 >= 1000 ? `${(Number(n) / 1e9).toFixed(2)}GB` : `${(Number(n) / 1e6).toFixed(1)}MB`);
const num = (n: unknown) => Number(n ?? 0).toLocaleString("en-US");

async function name(env: Env, path: string, fallback: string) {
  try { return (await dget<{ name: string }>(env, path)).name; } catch { return fallback; }
}

/** 運営者専用。本文は一切表示しない。 */
export async function adminReply(env: Env, i: any) {
  const uid = String(i.member?.user?.id ?? i.user?.id ?? "");
  if (!env.ADMIN_USER_ID || uid !== env.ADMIN_USER_ID) return reply("このコマンドは運営者だけが使えます。");

  const api = internal(env);
  const sub = i.data?.options?.[0];
  const get = async <T>(path: string): Promise<T | null> => {
    const r = await api.json("GET", path);
    return r.ok ? r.json<T>() : null;
  };

  switch (sub?.name) {
    case "stats": {
      const s = await get<any>("/admin/stats");
      if (!s) return reply("集計を取得できませんでした。");
      const act = (a: string) => s.actions.find((x: any) => x.action === a) ?? { n: 0, d1: 0, d7: 0 };
      const f = (label: string, a: string): Field => { const x = act(a); return { name: label, value: `累計 **${num(x.n)}**\n24時間 ${num(x.d1)}\n7日 ${num(x.d7)}`, inline: true }; };
      return embed("全体の集計", { fields: [
        { name: "サーバー", value: num(s.guilds), inline: true },
        { name: "チャンネル", value: `${num(s.channels)}(キー有効 ${num(s.active_channels)})`, inline: true },
        { name: "有効なキー", value: num(s.active_keys), inline: true },
        { name: "本文", value: `${num(s.messages)} 件`, inline: true },
        { name: "画像", value: `${num(s.files_stored)} 枚(記録 ${num(s.files)})`, inline: true },
        { name: "容量", value: mb(s.bytes), inline: true },
        f("/connect(キー発行)", "key_issued"), f("キー失効", "key_revoked"), f("/disconnect", "channel_deleted"),
      ] });
    }
    case "guilds": {
      const rows = await get<any[]>("/admin/guilds");
      if (!rows) return reply("集計を取得できませんでした。");
      const names = await Promise.all(rows.map((r) => name(env, `/guilds/${r.guild_id}`, "(取得不可)")));
      return embed("サーバー別(本文数の上位)", { description: rows.map((r, n) =>
        `**${names[n]}** \`${r.guild_id}\`\nch ${num(r.channels)} / 本文 ${num(r.messages)} / 画像 ${num(r.files)} / ${mb(r.bytes)}`).join("\n\n") || "なし" });
    }
    case "channels": {
      const g = sub.options?.find((o: any) => o.name === "guild")?.value;
      const rows = await get<any[]>(`/admin/channels${g ? `?guild=${encodeURIComponent(String(g))}` : ""}`);
      if (!rows) return reply("集計を取得できませんでした。サーバーIDを確認してください。");
      const names = await Promise.all(rows.map((r) => name(env, `/channels/${r.channel_id}`, "(取得不可)")));
      return embed("チャンネル別(本文数の上位)", { description: rows.map((r, n) =>
        `**#${names[n]}** \`${r.channel_id}\` サーバー \`${r.guild_id}\`\n本文 ${num(r.messages)} / 画像 ${num(r.files)} / ${mb(r.bytes)} / キー ${num(r.active_keys)}${Number(r.backfill_done) ? "" : " / 過去分取得中"}`).join("\n\n") || "なし" });
    }
    case "audit": {
      const rows = await get<any[]>("/admin/audit");
      if (!rows) return reply("記録を取得できませんでした。");
      return embed("直近の操作(UTC)", { description: rows.map((r) =>
        `\`${String(r.at).slice(0, 19).replace("T", " ")}\` **${r.action}** ch \`${r.channel_id ?? "-"}\` by \`${r.actor}\``).join("\n") || "なし" });
    }
    default:
      return reply("stats / guilds / channels / audit のどれかを指定してください。");
  }
}
