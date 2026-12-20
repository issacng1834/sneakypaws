'use client';

import React, { useState } from 'react';
import { api } from '@/lib/api';
import { ITEM_INFO, MATERIAL_INFO } from '@/lib/gameData';
import { playButtonBeep, playFail, playSuccess } from '@/lib/sound';
import type { Cat, GameStatePayload, InventoryItem, MaterialItem, Player } from '@/lib/types';

interface ShopWardrobeModalProps {
  player: Player;
  cat: Cat;
  inventory: InventoryItem[];
  materials: MaterialItem[];
  onUpdateState: (next: GameStatePayload, toastMsg?: string) => void;
  onClose: () => void;
}

export const ShopWardrobeModal: React.FC<ShopWardrobeModalProps> = ({
  player,
  cat,
  inventory,
  materials,
  onUpdateState,
  onClose,
}) => {
  const [tab, setTab] = useState<'shop' | 'wardrobe' | 'gacha' | 'food'>('shop');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [gachaResult, setGachaResult] = useState<string | null>(null);

  let equippedFurniture: string[] = [];
  try {
    equippedFurniture = JSON.parse(cat.equipped_furniture || '[]');
  } catch {
    equippedFurniture = [];
  }

  const shopItems = Object.values(ITEM_INFO).filter((i) => i.price > 0);
  const ownedMap = Object.fromEntries(inventory.map((i) => [i.item_id, i.quantity]));

  const buy = async (itemId: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await api.buyShopItem(player.academy_id, itemId);
      playSuccess();
      onUpdateState(res, res.toast);
      setMsg(res.toast || '購買成功！');
    } catch (e) {
      playFail();
      setMsg(e instanceof Error ? e.message : '購買失敗');
    } finally {
      setBusy(false);
    }
  };

  const equip = async (itemId: string, kind: 'accessory' | 'furniture') => {
    setBusy(true);
    try {
      const res = await api.equipWardrobe(player.academy_id, itemId, kind);
      playButtonBeep();
      onUpdateState(res);
      setMsg('已更新裝扮／貓屋擺設！');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : '操作失敗');
    } finally {
      setBusy(false);
    }
  };

  const spin = async () => {
    setBusy(true);
    setGachaResult(null);
    setMsg(null);
    try {
      const res = await api.spinGacha(player.academy_id);
      playSuccess();
      onUpdateState(res);
      const wonName = res.wonItem?.name || '神秘好禮';
      setGachaResult(`🎉 扭蛋轉出：【${wonName}】！`);
    } catch (e) {
      playFail();
      setMsg(e instanceof Error ? e.message : '扭蛋失敗');
    } finally {
      setBusy(false);
    }
  };

  const eat = async (source: 'inventory' | 'material', code: string) => {
    setBusy(true);
    try {
      const res = await api.useConsumable(player.academy_id, source, code);
      playSuccess();
      onUpdateState(res, res.toast);
      setMsg(res.toast || '好味！');
    } catch (e) {
      playFail();
      setMsg(e instanceof Error ? e.message : '失敗');
    } finally {
      setBusy(false);
    }
  };

  const consumables = inventory.filter(
    (i) => i.quantity > 0 && ITEM_INFO[i.item_id]?.category === 'consumable'
  );
  const dishes = materials.filter(
    (m) => m.quantity > 0 && MATERIAL_INFO[m.material_code]?.kind !== 'material'
  );

  return (
    <div className="absolute inset-0 z-30 bg-[#c7d3a8] p-2.5 flex flex-col gap-2">
      <div className="flex items-center justify-between border-b-2 border-[#203018] pb-1">
        <span className="text-xs font-black">🛍️ 商店・衣櫃・扭蛋 (🪙{player.coins})</span>
        <button
          type="button"
          onClick={onClose}
          className="px-2 py-0.5 rounded bg-[#203018] text-[#c7d3a8] text-[10px] font-black"
        >
          關閉
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1 text-[10px] font-black">
        {[
          { id: 'shop', label: '金幣商店' },
          { id: 'wardrobe', label: '裝修換裝' },
          { id: 'gacha', label: '街角扭蛋' },
          { id: 'food', label: '料理餅乾' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              playButtonBeep();
              setTab(t.id as typeof tab);
            }}
            className={`py-1 rounded border border-[#203018] ${
              tab === t.id ? 'bg-[#203018] text-[#c7d3a8]' : 'bg-[#d9e4be]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {msg && (
        <div className="text-[10px] font-black bg-[#203018] text-[#c7d3a8] rounded px-2 py-1">
          {msg}
        </div>
      )}

      <div className="flex-1 overflow-y-auto flex flex-col gap-1.5">
        {tab === 'shop' &&
          shopItems.map((item) => (
            <div
              key={item.id}
              className="bg-[#d9e4be] border border-[#203018] rounded p-1.5 flex items-center justify-between gap-2 text-[10px]"
            >
              <div>
                <div className="font-black">
                  {item.icon} {item.name}{' '}
                  <span className="text-[#445a34]">
                    ({item.category === 'furniture' ? '傢俬' : item.category === 'prank' ? '整蠱' : '飾物'})
                  </span>
                </div>
                <div className="text-[9px] text-[#445a34]">{item.desc}</div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => buy(item.id)}
                className="px-2 py-1 rounded bg-[#203018] text-[#c7d3a8] font-black whitespace-nowrap"
              >
                {item.price}🪙
              </button>
            </div>
          ))}

        {tab === 'wardrobe' && (
          <>
            <div className="text-[10px] font-black">🎀 貓咪飾物（點擊裝備）：</div>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => equip('', 'accessory')}
                className={`px-2 py-1 rounded border border-[#203018] text-[10px] font-black ${
                  !cat.equipped_item ? 'bg-[#203018] text-[#c7d3a8]' : 'bg-[#d9e4be]'
                }`}
              >
                除下飾物
              </button>
              {Object.values(ITEM_INFO)
                .filter((i) => i.category === 'accessory' && (ownedMap[i.id] || 0) > 0)
                .map((i) => (
                  <button
                    key={i.id}
                    type="button"
                    onClick={() => equip(i.id, 'accessory')}
                    className={`px-2 py-1 rounded border border-[#203018] text-[10px] font-black ${
                      cat.equipped_item === i.id ? 'bg-[#203018] text-[#c7d3a8]' : 'bg-[#d9e4be]'
                    }`}
                  >
                    {i.icon} {i.name}
                  </button>
                ))}
            </div>

            <div className="text-[10px] font-black mt-2">🛋️ 房間傢俬（點擊擺放／收起）：</div>
            <div className="flex flex-wrap gap-1">
              {Object.values(ITEM_INFO)
                .filter((i) => i.category === 'furniture' && (ownedMap[i.id] || 0) > 0)
                .map((i) => {
                  const placed = equippedFurniture.includes(i.id);
                  return (
                    <button
                      key={i.id}
                      type="button"
                      onClick={() => equip(i.id, 'furniture')}
                      className={`px-2 py-1 rounded border border-[#203018] text-[10px] font-black ${
                        placed ? 'bg-[#e06d53] text-white' : 'bg-[#d9e4be]'
                      }`}
                    >
                      {i.icon} {i.name} {placed ? '✓已擺放' : ''}
                    </button>
                  );
                })}
            </div>
          </>
        )}

        {tab === 'gacha' && (
          <div className="flex flex-col items-center justify-center flex-1 gap-3 bg-[#d9e4be] border-2 border-[#203018] rounded p-3 text-center">
            <div className="text-4xl">🎰</div>
            <div className="text-xs font-black">街角扭蛋機（50 🪙 / 次）</div>
            <div className="text-[10px] font-bold text-[#445a34]">
              有機會抽出迷你皇冠、魚乾頭飾、星星眼鏡、港式霓虹燈牌或神秘變身餅乾！
            </div>
            {gachaResult && (
              <div className="text-xs font-black bg-[#e06d53] text-white px-3 py-1.5 rounded animate-bounce">
                {gachaResult}
              </div>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={spin}
              className="px-5 py-2 rounded bg-[#203018] text-[#c7d3a8] text-xs font-black active:scale-95"
            >
              扭一次！ (50🪙)
            </button>
          </div>
        )}

        {tab === 'food' && (
          <div className="flex flex-col gap-1.5">
            {consumables.length === 0 && dishes.length === 0 && (
              <div className="text-[10px] text-[#445a34] text-center py-6 font-bold">
                暫時無神秘餅乾或煉金料理，去扭蛋機或煉金大煲整啲返嚟啦！
              </div>
            )}
            {consumables.map((c) => {
              const info = ITEM_INFO[c.item_id];
              return (
                <div key={c.item_id} className="bg-[#d9e4be] border border-[#203018] rounded p-1.5 flex items-center justify-between text-[10px]">
                  <div>
                    <div className="font-black">{info.icon} {info.name} x{c.quantity}</div>
                    <div className="text-[9px] text-[#445a34]">{info.desc}</div>
                  </div>
                  <button type="button" onClick={() => eat('inventory', c.item_id)} className="px-2 py-1 rounded bg-[#203018] text-[#c7d3a8] font-black">
                    餵食
                  </button>
                </div>
              );
            })}
            {dishes.map((d) => {
              const info = MATERIAL_INFO[d.material_code];
              return (
                <div key={d.material_code} className="bg-[#d9e4be] border border-[#203018] rounded p-1.5 flex items-center justify-between text-[10px]">
                  <div>
                    <div className="font-black">{info.icon} {info.name} x{d.quantity}</div>
                    <div className="text-[9px] text-[#445a34]">{info.desc}</div>
                  </div>
                  <button type="button" onClick={() => eat('material', d.material_code)} className="px-2 py-1 rounded bg-[#203018] text-[#c7d3a8] font-black">
                    餵食
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
