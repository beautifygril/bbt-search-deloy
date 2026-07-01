"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { SearchResultItem } from "@/types";

interface VideoModalProps {
  item: SearchResultItem | null;
  currentIndex: number | null;
  total: number;
  onClose: () => void;
  onPrevious: () => void;
  onNext: () => void;
}

export function VideoModal({
  item,
  currentIndex,
  total,
  onClose,
  onPrevious,
  onNext
}: VideoModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyImageLabel, setCopyImageLabel] = useState("复制截图");
  const [downloadLabel, setDownloadLabel] = useState("下载图片");

  const hasVideo = useMemo(() => Boolean(item?.videoUrl), [item?.videoUrl]);

  useEffect(() => {
    if (!item) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }

      if (event.key === "ArrowLeft") {
        onPrevious();
      }

      if (event.key === "ArrowRight") {
        onNext();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [item, onClose, onNext, onPrevious]);

  useEffect(() => {
    if (!item || !videoRef.current) {
      return;
    }

    const video = videoRef.current;
    const jumpToTarget = () => {
      video.currentTime = item.startTime;
      void video.play().catch(() => undefined);
    };

    video.load();
    video.addEventListener("loadedmetadata", jumpToTarget, { once: true });

    return () => {
      video.removeEventListener("loadedmetadata", jumpToTarget);
    };
  }, [item]);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (copyImageLabel === "复制截图") {
      return;
    }

    const timer = window.setTimeout(() => setCopyImageLabel("复制截图"), 1800);
    return () => window.clearTimeout(timer);
  }, [copyImageLabel]);

  useEffect(() => {
    if (downloadLabel === "下载图片") {
      return;
    }

    const timer = window.setTimeout(() => setDownloadLabel("下载图片"), 1800);
    return () => window.clearTimeout(timer);
  }, [downloadLabel]);

  const handleCopyLink = async () => {
    if (!item) {
      return;
    }

    const targetUrl = new URL(window.location.href);
    targetUrl.pathname = "/search";
    targetUrl.searchParams.set("line", item.id);

    const currentQuery = targetUrl.searchParams.get("q")?.trim();
    if (!currentQuery) {
      targetUrl.searchParams.delete("q");
    }

    try {
      await navigator.clipboard.writeText(targetUrl.toString());
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const renderScreenshotBlob = async () => {
    const video = videoRef.current;
    if (!video || !item) {
      throw new Error("当前没有可截图的视频");
    }

    const frameWidth = video.videoWidth || 1280;
    const frameHeight = video.videoHeight || 720;
    const footerHeight = Math.round(frameHeight * 0.2);
    const canvas = document.createElement("canvas");
    canvas.width = frameWidth;
    canvas.height = frameHeight + footerHeight;

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("无法创建截图画布");
    }

    context.drawImage(video, 0, 0, frameWidth, frameHeight);

    const gradient = context.createLinearGradient(0, frameHeight * 0.68, 0, frameHeight);
    gradient.addColorStop(0, "rgba(0,0,0,0)");
    gradient.addColorStop(1, "rgba(0,0,0,0.82)");
    context.fillStyle = gradient;
    context.fillRect(0, frameHeight * 0.62, frameWidth, frameHeight * 0.38);

    context.fillStyle = "#ffffff";
    context.font = `${Math.max(28, Math.round(frameWidth * 0.03))}px "Segoe UI", sans-serif`;
    context.fillText(item.textEn, Math.round(frameWidth * 0.06), frameHeight - 88);

    context.fillStyle = "#ffd86b";
    context.font = `${Math.max(24, Math.round(frameWidth * 0.024))}px "Segoe UI", sans-serif`;
    context.fillText(item.textZh, Math.round(frameWidth * 0.06), frameHeight - 44);

    context.fillStyle = "#ffffff";
    context.fillRect(0, frameHeight, frameWidth, footerHeight);
    context.fillStyle = "#64748b";
    context.font = `${Math.max(18, Math.round(frameWidth * 0.018))}px "Segoe UI", sans-serif`;
    context.fillText(item.episodeCode, Math.round(frameWidth * 0.06), frameHeight + 46);
    context.fillText(item.displayTime, frameWidth - Math.round(frameWidth * 0.14), frameHeight + 46);

    context.fillStyle = "#0f172a";
    context.font = `${Math.max(30, Math.round(frameWidth * 0.03))}px "Segoe UI", sans-serif`;
    context.fillText(item.textEn, Math.round(frameWidth * 0.16), frameHeight + 46);

    context.fillStyle = "#94a3b8";
    context.font = `${Math.max(24, Math.round(frameWidth * 0.022))}px "Segoe UI", sans-serif`;
    context.fillText(item.textZh, Math.round(frameWidth * 0.16), frameHeight + 88);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );

    if (!blob) {
      throw new Error("无法生成截图文件");
    }

    return blob;
  };

  const handleCopyScreenshot = async () => {
    try {
      const blob = await renderScreenshotBlob();

      if (!(navigator.clipboard && "ClipboardItem" in window)) {
        throw new Error("当前浏览器不支持图片写入剪贴板");
      }

      const clipboardItem = new ClipboardItem({ "image/png": blob });
      await navigator.clipboard.write([clipboardItem]);
      setCopyImageLabel("已复制");
    } catch (error) {
      if (error instanceof Error && error.message.includes("不支持")) {
        setCopyImageLabel("浏览器不支持");
        return;
      }

      setCopyImageLabel("复制失败");
    }
  };

  const handleDownloadScreenshot = async () => {
    try {
      if (!item) {
        throw new Error("当前没有可下载的内容");
      }

      const blob = await renderScreenshotBlob();
      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = `${item.episodeCode.toLowerCase()}-${Math.floor(item.startTime)}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(downloadUrl);
      setDownloadLabel("已下载");
    } catch {
      setDownloadLabel("下载失败");
    }
  };

  if (!item) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172acc] p-4 backdrop-blur-sm md:p-8">
      <div className="relative w-full max-w-5xl overflow-hidden rounded-[28px] bg-white shadow-[0_35px_100px_rgba(15,23,42,0.35)]">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-20 rounded-full bg-black/55 px-3 py-1 text-sm text-white transition hover:bg-black/70"
        >
          关闭
        </button>

        <div className="flex flex-col">
          <div className="bg-black">
            {hasVideo ? (
              <video
                ref={videoRef}
                key={item.id}
                src={item.videoUrl ?? undefined}
                controls
                playsInline
                className="aspect-video w-full bg-black"
              />
            ) : (
              <div className="flex aspect-video items-center justify-center text-sm text-white/70">
                当前素材还没有可播放视频
              </div>
            )}
          </div>

          <div className="bg-white px-6 py-5 md:px-8">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="mb-3 flex items-center gap-3">
                  <span className="rounded-xl bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700">
                    {item.episodeCode}
                  </span>
                </div>
                <div className="text-2xl font-semibold leading-snug text-slate-900">
                  {item.textEn}
                </div>
                <div className="mt-2 text-lg leading-relaxed text-slate-500">
                  {item.textZh}
                </div>
              </div>

              <div className="shrink-0 pt-1 text-sm text-slate-400">
                {item.displayTime}
              </div>
            </div>

            <div className="mt-5 border-t border-slate-200 pt-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-3 text-sm text-slate-400">
                  <button
                    type="button"
                    onClick={onPrevious}
                    className="rounded-full border border-slate-200 px-4 py-2 text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-700"
                  >
                    ← 上一条
                  </button>
                  <div className="min-w-16 text-center font-medium text-slate-500">
                    {currentIndex !== null ? `${currentIndex + 1} / ${total}` : ""}
                  </div>
                  <button
                    type="button"
                    onClick={onNext}
                    className="rounded-full border border-slate-200 px-4 py-2 text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    下一条 →
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="rounded-full bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-200"
                  >
                    {copied ? "已复制" : "复制链接"}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyScreenshot}
                    className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-white transition hover:brightness-105"
                  >
                    {copyImageLabel}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadScreenshot}
                    className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700"
                  >
                    {downloadLabel}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
