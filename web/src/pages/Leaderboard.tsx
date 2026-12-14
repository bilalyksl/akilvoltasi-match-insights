import { localizeCatalogText } from '../lib/catalogLocale';
import { t, useLanguage, getLocale } from '../lib/i18n';
import PlayerRoomLink from '../components/PlayerRoomLink';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import UserAvatar from '../components/UserAvatar';
import NeonLayout from '../components/NeonLayout';
import LevelProgress from '../components/progression/LevelProgress';
import { subscribeLeaderboardRefresh } from '../hooks/useLeaderboardRefresh';
import { errorMessage, getLeaderboards } from '../services/progressionService';
import type { Leaderboards } from '../types/progression';

export default function Leaderboard() {
  useLanguage();
  const [params, setParams] = useSearchParams();

  const [data, setData] = useState<Leaderboards | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState('');
  const [focusOwn, setFocusOwn] = useState(0);
  const ownRow = useRef<HTMLTableRowElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    let active = true; let version = 0;
    const load = async () => {
      const request = ++version;
      try { const result = await getLeaderboards(); if (active && request === version) { setData(result); setError(''); } }
      catch (err) { if (active && request === version) setError(errorMessage(err)); }
    };
    const stop = subscribeLeaderboardRefresh(load);
    return () => { active = false; stop(); };
  }, [retry]);
  const enabled = [data?.visibility?.levels_enabled ?? true, data?.visibility?.wins_enabled ?? true];
  const available = [0, 1].filter(index => enabled[index]);
  const wins = enabled[1] && (params.get('tab') === 'wins' || !enabled[0]);
  const own = wins ? data?.my_wins : data?.my_level;
  const searchTerm = query.trim().toLocaleLowerCase(getLocale());
  const matches = (row: { username: string }) => row.username.toLocaleLowerCase(getLocale()).includes(searchTerm);
  const levels = data?.levels.filter(matches) ?? [];
  const victories = data?.wins.filter(matches) ?? [];
  const rows = wins ? data?.wins ?? [] : data?.levels ?? [];
  const visibleCount = wins ? victories.length : levels.length;
  const ownInTable = rows.some(row => row.user_id === own?.user_id);
  useEffect(() => {
    if (focusOwn > 0) {
      ownRow.current?.focus({ preventScroll: true });
      ownRow.current?.scrollIntoView({ block: 'center', inline: 'nearest' });
    }
  }, [focusOwn]);
  function clearSearch() { setQuery(''); searchInput.current?.focus(); }
  return <NeonLayout><main className="flex-1 w-full max-w-6xl mx-auto p-4 md:p-8 space-y-6">
    <Link to="/menu" className="text-neonCyan text-sm">{t("← Ana menü", "← Main menu")}</Link>
    <h1 className="text-3xl md:text-5xl font-black">{t("ARENANIN EN İYİLERİ", "THE ARENA'S BEST")}</h1>
    {data && available.length > 0 && <div role="tablist" aria-label={t("Liderlik türü", "Leaderboard type")} className="flex gap-3">
      {[t('Seviye / XP','Level / XP'), t("Kazanma Sayısı", "Wins")].map((label, index) => enabled[index] && <button key={label} ref={node => { tabs.current[index] = node; }} id={`ranking-tab-${index}`} role="tab" aria-selected={wins === (index === 1)} aria-controls="ranking-panel" tabIndex={wins === (index === 1) ? 0 : -1} onKeyDown={event => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) { event.preventDefault(); const next = event.key === 'Home' ? available[0] : event.key === 'End' ? available[available.length - 1] : available[(available.indexOf(index) + 1) % available.length]; setParams({ tab: next ? 'wins' : 'level' }); tabs.current[next]?.focus(); } }} onClick={() => setParams({ tab: index ? 'wins' : 'level' })} className={`flex-1 rounded-2xl border-2 border-black px-4 py-4 text-sm font-black shadow-[4px_4px_0_#000] ${wins === (index === 1) ? 'bg-neonGreen text-black' : 'bg-cardPop text-white'}`}>{label}</button>)}
    </div>}
    {data && available.length === 0 && <p role="status" className="rounded-2xl bg-cardPop p-6 text-zinc-300">{t("Liderlik tabloları şu anda kapalı.", "Leaderboards are currently disabled.")}</p>}
    {error && <p role="alert" className="text-neonPink">{error} <button onClick={() => setRetry(n => n + 1)}>{t("Tekrar dene", "Try again")}</button></p>}
    {!data && !error && <p role="status">{t("Liderlik yükleniyor…", "Loading leaderboard…")}</p>}
    {data && available.length > 0 && <section id="ranking-panel" role="tabpanel" aria-labelledby={`ranking-tab-${wins ? 1 : 0}`} className="bg-cardPop rounded-3xl border-4 border-black p-4 md:p-6 shadow-[6px_6px_0_#000]">
      <h2 className="text-2xl font-black mb-2">{wins ? t("Kazanma Liderliği", "Wins leaderboard") : t("Seviye Liderliği", "Level leaderboard")}</h2><p className="text-xs text-zinc-400 mb-5">{t("İlk 100 oyuncu · Eşitliklerde sabit kullanıcı sırası", "Top 100 players · Ties use a stable user order")}</p>
      <div className="flex flex-wrap items-end gap-3 mb-4">
        <label className="flex-1 min-w-0 text-sm font-bold" htmlFor="ranking-search">{t("Oyuncu ara", "Search players")} <input ref={searchInput} id="ranking-search" type="search" value={query} onChange={event => setQuery(event.target.value)} aria-describedby="ranking-search-help" aria-controls="ranking-table" placeholder={t("Kullanıcı adı…", "Username…")} className="mt-2 block w-full rounded-xl border border-white/25 bg-black px-3 py-3 focus-visible:outline-2 focus-visible:outline-neonCyan" />
        </label>
        {query && <button onClick={clearSearch} className="min-h-11 px-3 text-neonCyan font-bold text-sm">{t("Aramayı temizle", "Clear search")}</button>}
        {ownInTable && <button onClick={() => { setQuery(''); setFocusOwn(value => value + 1); }} className="min-h-11 rounded-xl bg-neonGreen px-4 py-3 text-black font-black text-sm">{t("Tabloda beni bul", "Find me in the table")}</button>}
      </div>
      <p id="ranking-search-help" className="text-xs text-zinc-400 mb-2">{t("Arama yalnızca bu tabloda gösterilen ilk 100 oyuncuyu kapsar. Sıra numaraları genel sıralamadaki yerini gösterir.", "Search covers only the top 100 players shown in this table. Rank numbers show overall positions.")}</p>
      <p role="status" className="text-xs text-zinc-300 mb-4">{rows.length} {t("oyuncudan", "players, with")} {visibleCount} {t("gösteriliyor.", "shown.")}</p>
      {searchTerm && rows.length > 0 && visibleCount === 0 && <p className="rounded-xl bg-black/30 p-4 mb-4 text-sm">{t("Bu tabloda aramana uygun oyuncu bulunamadı.", "No players match your search in this table.")}</p>}
      <div tabIndex={0} role="region" aria-label={t("Sıralama tablosu; tüm sütunlar için yatay kaydır", "Leaderboard; scroll horizontally to see all columns")} className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-neonCyan"><table id="ranking-table" className="w-full min-w-[620px] text-left text-sm"><thead className="text-neonCyan"><tr>{(wins ? [t("Sıra", "Rank"), t("Avatar + Çerçeve", "Avatar + Frame"), t("Kullanıcı", "User"), t("Seviye", "Level"), t("Toplam Kazanma", "Total wins"), t("Kazanma Oranı", "Win rate"), t("Toplam Oyun", "Total games")] : [t("Sıra", "Rank"), t("Avatar + Çerçeve", "Avatar + Frame"), t("Kullanıcı", "User"), t("Seviye", "Level"), 'XP', t("Seviye Rozeti", "Level badge"), t("Sonraki Seviye", "Next level")]).map(title => <th scope="col" key={title} className="px-3 py-3">{title}</th>)}</tr></thead>
        <tbody>{wins ? victories.map(row => <tr ref={row.user_id === own?.user_id ? ownRow : undefined} tabIndex={row.user_id === own?.user_id ? -1 : undefined} key={row.user_id} className={`focus:outline-2 focus:outline-neonCyan border-t border-white/10 ${row.user_id === own?.user_id ? 'bg-neonGreen/10' : ''}`}><td className="px-3 py-4 text-neonYellow">#{row.rank}</td><td className="px-3 py-4"><UserAvatar userId={row.user_id} username={row.username} avatarUrl={row.avatar_url} equippedFrame={row.equipped_frame} equippedTitle={null} showTitle={false} /></td><th scope="row" className="px-3 py-4"><PlayerRoomLink userId={row.user_id} username={row.username}>{row.username}</PlayerRoomLink>{row.equipped_title && <span className="block w-fit mt-1 rounded-full bg-neonPink/15 text-neonPink px-2 py-1 text-xs">{localizeCatalogText(row.equipped_title)}</span>}{row.badges?.map((badge,index) => <span key={index} title={t("Kazanılmış seviye rozeti", "Earned level badge")} className="inline-block text-xs text-neonYellow mr-1">✦ {localizeCatalogText(badge.name)}</span>)}</th><td className="px-3 py-4">{row.level}</td><td className="px-3 py-4 font-black text-neonGreen">{row.total_wins}</td><td className="px-3 py-4">%{row.win_rate}</td><td className="px-3 py-4">{row.total_games}</td></tr>) : levels.map(row => <tr ref={row.user_id === own?.user_id ? ownRow : undefined} tabIndex={row.user_id === own?.user_id ? -1 : undefined} key={row.user_id} className={`focus:outline-2 focus:outline-neonCyan border-t border-white/10 ${row.user_id === own?.user_id ? 'bg-neonGreen/10' : ''}`}><td className="px-3 py-4 text-neonYellow">#{row.rank}</td><td className="px-3 py-4"><UserAvatar userId={row.user_id} username={row.username} avatarUrl={row.avatar_url} equippedFrame={row.equipped_frame} equippedTitle={null} showTitle={false} /></td><th scope="row" className="px-3 py-4"><PlayerRoomLink userId={row.user_id} username={row.username}>{row.username}</PlayerRoomLink>{row.equipped_title && <span className="block w-fit mt-1 rounded-full bg-neonPink/15 text-neonPink px-2 py-1 text-xs">{localizeCatalogText(row.equipped_title)}</span>}{row.badges?.map((badge,index) => <span key={index} title={t("Kazanılmış seviye rozeti", "Earned level badge")} className="inline-block text-xs text-neonYellow mr-1">✦ {localizeCatalogText(badge.name)}</span>)}</th><td className="px-3 py-4 font-black">{row.level}</td><td className="px-3 py-4">{row.xp.toLocaleString(getLocale())}</td><td className="px-3 py-4"><span className="inline-block rounded-lg bg-black text-neonPink px-3 py-2">{localizeCatalogText(row.level_name)}</span></td><td className="px-3 py-4"><LevelProgress xp={row.xp} floor={row.level_xp} next={row.next_level_xp} /></td></tr>)}</tbody>
      </table></div>
      {(wins ? data.wins : data.levels).length === 0 && <p className="text-zinc-400 py-6">{t("Henüz sıralama verisi yok.", "No leaderboard data yet.")}</p>}
    </section>}
    {data && available.length > 0 && <div className="sticky bottom-4 z-10 rounded-2xl border-2 border-neonGreen bg-black px-5 py-4 text-neonGreen font-black shadow-lg" aria-live="polite">{own && <UserAvatar username={own.username} avatarUrl={own.avatar_url} equippedFrame={own.equipped_frame} equippedTitle={own.equipped_title ?? null} className="mr-4 align-middle" />}{own ? t("Senin sıran: #{v0} - Level {v1}", "Your rank: #{v0} - Level {v1}", {v0: own.rank, v1: own.level}) : t("Senin sıran: henüz sıralamada değilsin", "Your rank: not ranked yet")}{own && !ownInTable && <p className="text-xs text-zinc-300 mt-2">{t("İlk 100 dışında olsan da genel sıran burada görünür.", "Your overall rank appears here even if you are outside the top 100.")}</p>}{wins && data?.my_wins && <span className="block text-xs text-zinc-300 mt-1">{data.my_wins.total_wins} {t("kazanma · %", "wins · %")}{data.my_wins.win_rate} {t("kazanma oranı", "win rate")}</span>}</div>}
  </main></NeonLayout>;
}
