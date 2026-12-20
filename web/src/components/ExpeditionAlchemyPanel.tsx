'use client';

import React, { useState } from 'react';
import { api } from '@/lib/api';
import { HK_MAPS, MATERIAL_INFO } from '@/lib/gameData';
import { playButtonBeep, playFail, playSuccess } from '@/lib/sound';
import type { Expedition, MaterialItem } from '@/lib/types';

interface ExpeditionAlchemyPanelProps {
  academyId: string;
  activeExpedition: Expedition | null;
  materials: MaterialItem[];
  serverTime: number;
  onRefreshState: () => Promise<void>;
}

export const ExpeditionAlchemyPanel: React.FC<ExpeditionAlchemyPanelProps> = ({
  academyId,
  activeExpedition,
  materials,
  serverTime,
  onRefreshState,
}) => {
  const [subTab, setSubTab] = useState<'map' | 'alchemy'>('map');
  const [partnerId, setPartnerId] = useState('');
  const [selectedMats, setSelectedMats] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const rawMaterials = materials.filter(
    (m) => m.quantity > 0 && MATERIAL_INFO[m.material_code]?.kind === 'material'
  );

  const startExp = async (mapId: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await api.startExpedition(academyId, mapId, partnerId.trim() || undefined);
      playSuccess();
      setMsg('🗺️ 貓咪探險隊出發啦！');
      await onRefreshState();
    } catch (e) {
      playFail();
      setMsg(e instanceof Error ? e.message : '出發失敗');
    } finally {
      setBusy(false);
    }
  };

  const claimExp = async () => {
    if (!activeExpedition) return;
    setBusy(true);
    try {
      const res = await api.claimExpedition(academyId, activeExpedition.id);
      playSuccess();
      setMsg(res.logText);
      await onRefreshState();
    } catch (e) {
      playFail();
      setMsg(e instanceof Error ? e.message : '領取失敗');
    } finally {
      setBusy(false);
    }
  };

  const toggleMat = (code: string) => {
    playButtonBeep();
    if (selectedMats.includes(code)) {
      setSelectedMats((prev) => prev.filter((x) => x !== code));
    } else if (selectedMats.length < 3) {
      setSelectedMats((prev) => [...prev, code]);
    }
  };

  const brew = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await api.craftAlchemy(academyId, selectedMats);
      playSuccess();
      setSelectedMats([]);
      setMsg(`🍲 煉金成功！整出【${res.resultDish.name}】！（可去屋企「商店→料理餅乾」餵食）`);
      await onRefreshState();
    } catch (e) {
      playFail();
      setMsg(e instanceof Error ? e.message : '煉金失敗');
    } finally {
      setBusy(false);
    }
  };

  const remainMin =
    activeExpedition && activeExpedition.ends_at > serverTime
      ? Math.ceil((activeExpedition.ends_at - serverTime) / 60_000)
      : 0;

  return (
    <div className="flex flex-col gap-2 h-full">
      <div className="flex items-center justify-between border-b-2 border-[#203018] pb-1">
        <span className="text-xs font-black">🗺️ 探險隊 & 🍲 煉金大煲</span>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setSubTab('map');
            }}
            className={`px-2 py-0.5 rounded text-[10px] font-black border border-[#203018] ${
              subTab === 'map' ? 'bg-[#203018] text-[#c7d3a8]' : 'bg-[#d9e4be]'
            }`}
          >
            香港探險
          </button>
          <button
            type="button"
            onClick={() => {
              playButtonBeep();
              setSubTab('alchemy');
            }}
            className={`px-2 py-0.5 rounded text-[10px] font-black border border-[#203018] ${
              subTab === 'alchemy' ? 'bg-[#203018] text-[#c7d3a8]' : 'bg-[#d9e4be]'
            }`}
          >
            煉金大煲
          </button>
        </div>
      </div>

      {msg && (
        <div className="text-[10px] font-black bg-[#203018] text-[#c7d3a8] rounded px-2 py-1">
          {msg}
        </div>
      )}

      {subTab === 'map' ? (
        <div className="flex flex-col gap-1.5 flex-1 overflow-y-auto">
          {activeExpedition ? (
            <div className="bg-[#d9e4be] border-2 border-[#203018] rounded p-2.5 flex flex-col gap-1.5">
              <div className="text-xs font-black">
                {activeExpedition.status === 'completed'
                  ? '🎉 探險完成返嚟啦！'
                  : `⏳ 探險中…剩餘約 ${remainMin} 分鐘`}
              </div>
              {activeExpedition.partner_name && (
                <div className="text-[10px] font-bold text-[#445a34]">
                  🤝 拍檔：{activeExpedition.partner_name}（時間加速 30%）
                </div>
              )}
              {activeExpedition.log_text && (
                <div className="text-[10px] font-bold">{activeExpedition.log_text}</div>
              )}
              {activeExpedition.status === 'in_progress' && (
                <button
                  type="button"
                  onClick={() => {
                    playButtonBeep();
                    const url = `${window.location.origin}/?help=exp_${activeExpedition.id}`;
                    const txt = `我隻貓去咗香港探險！幫手撳一下打氣加速 30%，仲送你免費肉泥 👉 ${url}`;
                    if (navigator.clipboard) void navigator.clipboard.writeText(txt);
                    setMsg('📣 已複製探險求助加速文案，快啲貼去 WhatsApp 啦！');
                  }}
                  className="py-1 rounded bg-[#e06d53] text-white text-[10px] font-black"
                >
                  📣 叫朋友幫手加速 (-30%)
                </button>
              )}
              {activeExpedition.status === 'completed' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={claimExp}
                  className="py-1.5 rounded bg-[#e06d53] text-white text-xs font-black animate-pulse"
                >
                  領取探險素材！
                </button>
              )}
            </div>
          ) : (
            <>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="（可選）輸入好友 6 位編號組隊加速 30%"
                value={partnerId}
                onChange={(e) => setPartnerId(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full px-2 py-1 rounded bg-[#e3ecd0] border border-[#203018] text-[10px] font-bold"
              />
              {HK_MAPS.map((m) => (
                <div
                  key={m.id}
                  className="bg-[#d9e4be] border border-[#203018] rounded p-2 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-[11px] font-black">{m.icon} {m.name} (15分鐘)</div>
                    <div className="text-[9px] text-[#445a34] font-bold">{m.desc}</div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => startExp(m.id)}
                    className="px-2.5 py-1 rounded bg-[#203018] text-[#c7d3a8] text-[10px] font-black"
                  >
                    出發
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2 flex-1 overflow-y-auto">
          <div className="bg-[#d9e4be] border border-[#203018] rounded p-2 text-[10px]">
            <div className="font-black">🍲 放入 2 至 3 件素材開始煉金：</div>
            <div className="text-[9px] text-[#445a34] mt-0.5">
              配方提示：瑤柱＋魚骨＝豪華海鮮｜蛋撻＋珍珠＝下午茶｜神秘草＋魚骨＝貓薄荷刺身｜亂溝＝暗黑料理！
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1 min-h-[24px]">
              {selectedMats.length === 0 ? (
                <span className="text-[#445a34]">未放入素材</span>
              ) : (
                selectedMats.map((c) => (
                  <span key={c} className="px-1.5 py-0.5 rounded bg-[#203018] text-[#c7d3a8] font-black">
                    {MATERIAL_INFO[c]?.icon} {MATERIAL_INFO[c]?.name}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1">
            {rawMaterials.length === 0 ? (
              <div className="text-[10px] text-[#445a34] font-bold">
                暫時無素材，快啲去香港地圖探險執啲返嚟啦！
              </div>
            ) : (
              rawMaterials.map((m) => {
                const info = MATERIAL_INFO[m.material_code];
                const picked = selectedMats.includes(m.material_code);
                return (
                  <button
                    key={m.material_code}
                    type="button"
                    onClick={() => toggleMat(m.material_code)}
                    className={`px-2 py-1 rounded border border-[#203018] text-[10px] font-black ${
                      picked ? 'bg-[#e06d53] text-white' : 'bg-[#d9e4be]'
                    }`}
                  >
                    {info?.icon} {info?.name} x{m.quantity}
                  </button>
                );
              })
            )}
          </div>

          <button
            type="button"
            disabled={busy || selectedMats.length < 2}
            onClick={brew}
            className="mt-auto py-2 rounded bg-[#203018] text-[#c7d3a8] text-xs font-black disabled:opacity-40"
          >
            🔥 開火煉金！ ({selectedMats.length}/3)
          </button>
        </div>
      )}
    </div>
  );
};
