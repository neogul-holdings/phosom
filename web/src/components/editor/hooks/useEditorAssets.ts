import { useState, useEffect } from "react";
import { assetsApi } from "@/lib/api/assets";
import { fetchApi } from "@/lib/api";
import type { AssetResponse } from "@/lib/api/types";

export function useEditorAssets() {
  const [myStickers, setMyStickers] = useState<string[]>([]);
  const [serverAssets, setServerAssets] = useState<AssetResponse[]>([]);
  const [publicAssets, setPublicAssets] = useState<AssetResponse[]>([]);
  const [likedAssets, setLikedAssets] = useState<AssetResponse[]>([]);

  useEffect(() => {
    const fetchAssets = async () => {
      try {
        const [myData, publicData, likedData] = await Promise.all([
          assetsApi.getMyAssets(),
          fetchApi<any>("/assets?size=30"),
          assetsApi.getLikedAssets({ size: 30 })
        ]);
        setServerAssets(myData.content || []);
        setPublicAssets((publicData.content || publicData) || []);
        setLikedAssets(likedData.content || []);
      } catch (error) {
        console.error("Failed to fetch assets:", error);
      }
    };
    fetchAssets();
  }, []);

  return {
    myStickers,
    setMyStickers,
    serverAssets,
    publicAssets,
    likedAssets,
  };
}
