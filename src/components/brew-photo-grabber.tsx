"use client";
import { useEffect } from "react";
import { isFreeBrew } from "@/domain/free-brew";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { getBrewPhoto, grabVideoFrame, saveBrewPhoto } from "@/infrastructure/media/brew-photo-store";

/** 沖煮中：悶蒸那一段結束時，從鏡頭預覽取一張當這杯的照片（原型 v46 live.js grab）。
 *  沒開鏡頭、或鏡頭還沒有畫面，就不取；那杯之後顯示豆袋靜物。已經有照片的杯子不會被蓋掉。 */
export function BrewPhotoGrabber({ brewId }: { brewId: string }) {
  useEffect(() => {
    let done = false, busy = false;
    const repository = new LocalBrewRepository();
    void getBrewPhoto(brewId).then(photo => { if (photo) done = true; });
    const tick = async () => {
      if (done || busy) return;
      const read = repository.getById(brewId);
      const brew = read.ok ? read.value : null;
      if (!brew?.startedAt) return;
      const bloomDone = brew.currentStageOrder >= 1 || brew.executionStatus === "completed" || (isFreeBrew(brew) && Date.now() - Date.parse(brew.startedAt) > 40_000);
      if (!bloomDone) return;
      const video = document.querySelector<HTMLVideoElement>('video[aria-label="鏡頭預覽"]');
      if (!video || video.readyState < 2 || !video.videoWidth) { if (brew.executionStatus === "completed") done = true; return; }
      busy = true;
      const image = await grabVideoFrame(video);
      if (image) done = await saveBrewPhoto({ brewId, image, takenAt: new Date().toISOString() });
      busy = false;
    };
    const timer = window.setInterval(() => void tick(), 1200);
    return () => window.clearInterval(timer);
  }, [brewId]);
  return null;
}
