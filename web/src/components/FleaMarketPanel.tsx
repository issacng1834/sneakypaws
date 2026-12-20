'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { ITEM_INFO, MATERIAL_INFO } from '@/lib/gameData';
import { playButtonBeep, playFail, playSuccess } from '@/lib/sound';
import type { FleaListing, InventoryItem, MaterialItem } from '@/lib/types';

interface FleaMarketPanelProps {
  academyId: string;
  inventory: InventoryItem[];
  materials: MaterialItem[];
  onRefreshState: () => Promise<void>;
}

export const FleaMarketPanel: React.FC<FleaMarketPanelProps> = ({
  academyId,
  inventory,
  materials,
  onRefreshState,
}) => {
  const [listings, setListings] = useState<FleaListing[]>([]);
  const [sellMode, setSellMode] = useState(false);
  const [sellTarget, setSellTarget] = useState('');
  const [sellPrice, setSellPrice] = useState('80');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.getMarket();
      setListings(res.listings);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const sellableOptions: Array<{ value: string; label: string }> = [
    ...inventory
      .filter((i) => i.quantity > 0 && ITEM_INFO[i.item_id])
      .map((i) => ({
        value: `inventory:${i.item_id}`,
        label: `${ITEM_INFO[i.item_id].icon} ${ITEM_INFO[i.item_id].name} (x${i.quantity})`,
      })),
    ...materials
      .filter((m) => m.quantity > 0 && MATERIAL_INFO[m.material_code])
      .map((m) => ({
        value: `material:${m.material_code}`,
        label: `${MATERIAL_INFO[m.material_code].icon} ${MATERIAL_INFO[m.material_code].name} (x${m.quantity})`,
      })),
  ];

  const handleList = async () => {
    const val = sellTarget || sellableOptions[0]?.value;
    if (!val) return;
    const [itemType, itemCode] = val.split(':') as ['inventory' | 'material', string];
    setBusy(true);
    setMsg(null);
    try {
      const res = await api.listMarket(academyId, itemType, itemCode, Number(sellPrice || 80));
      playSuccess();
      setMsg(res.message);
      setSellMode(false);
      await load();
      await onRefreshState();
    } catch (e) {
      playFail();
      setMsg(e instanceof Error ? e.message : '上架失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleBuy = async (listingId: number) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await api.buyMarket(academyId, listingId);
      playSuccess();
      setMsg(res.message);
      await load();
      await onRefreshState();
    } catch (e) {
      playFail();
      setMsg(e instanceof Error ? e.message : '購買失敗');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 flex-1 overflow-hidden">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-black">🏷️ 貓砂盆黑市交易所</span>
        <button
          type="button"
          onClick={() => {
            playButtonBeep();
            setSellMode((v) => !v);
          }}
          className="px-2 py-0.5 rounded bg-[#e06d53] text-white text-[10px] font-black"
        >
          {sellMode ? '睇貨架' : '+ 我要擺攤'}
        </button>
      </div>

      {msg && (
        <div className="text-[10px] font-black bg-[#203018] text-[#c7d3a8] rounded px-2 py-1">
          {msg}
        </div>
      )}

      {sellMode ? (
        <div className="bg-[#d9e4be] border border-[#203018] rounded p-2 flex flex-col gap-2 text-[10px]">
          <div className="font-black">選擇要寄賣嘅物品或探險素材：</div>
          <select
            value={sellTarget || sellableOptions[0]?.value || ''}
            onChange={(e) => setSellTarget(e.target.value)}
            className="px-2 py-1 rounded bg-[#e3ecd0] border border-[#203018] font-bold"
          >
            {sellableOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            <span className="font-black">定價 (🪙)：</span>
            <input
              type="number"
              min={10}
              max={5000}
              value={sellPrice}
              onChange={(e) => setSellPrice(e.target.value)}
              className="w-24 px-2 py-1 rounded bg-[#e3ecd0] border border-[#203018] font-bold"
            />
          </div>
          <button
            type="button"
            disabled={busy || sellableOptions.length === 0}
            onClick={handleList}
            className="py-1.5 rounded bg-[#203018] text-[#c7d3a8] font-black"
          >
            確認擺攤上架
          </button>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto flex flex-col gap-1.5">
          {listings.length === 0 ? (
            <div className="text-[10px] text-[#445a34] font-bold text-center py-6">
              黑市暫時未有人擺攤，做第一個攤主啦！
            </div>
          ) : (
            listings.map((l) => {
              const info =
                l.item_type === 'inventory' ? ITEM_INFO[l.item_code] : MATERIAL_INFO[l.item_code];
              return (
                <div
                  key={l.id}
                  className="bg-[#d9e4be] border border-[#203018] rounded p-1.5 flex items-center justify-between text-[10px]"
                >
                  <div>
                    <div className="font-black">
                      {info?.icon || '📦'} {info?.name || l.item_code}
                    </div>
                    <div className="text-[9px] text-[#445a34]">
                      賣家：{l.seller_nickname} (#{l.seller_room_id})
                    </div>
                  </div>
                  {l.seller_room_id === academyId ? (
                    <span className="text-[9px] font-black text-[#445a34]">自己攤檔</span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleBuy(l.id)}
                      className="px-2 py-1 rounded bg-[#203018] text-[#c7d3a8] font-black"
                    >
                      {l.price}🪙 買
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
