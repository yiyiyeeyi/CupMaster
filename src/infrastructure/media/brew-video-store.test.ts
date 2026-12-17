import { describe, expect, it } from "vitest";
import { isVideoExpired, pickVideoMimeType, videoExpiresAt, videoFileName } from "./brew-video-store";

describe("brew video store helpers", () => {
  it("prefers mp4 and falls back to webm", () => {
    expect(pickVideoMimeType(type => type.startsWith("video/mp4"))).toBe("video/mp4;codecs=avc1");
    expect(pickVideoMimeType(type => type === "video/webm;codecs=vp8")).toBe("video/webm;codecs=vp8");
    expect(pickVideoMimeType(() => false)).toBeNull();
    expect(pickVideoMimeType(() => { throw new Error("nope"); })).toBeNull();
  });
  it("expires recordings after seven days", () => {
    const at = "2026-12-01T08:00:00.000Z";
    expect(videoExpiresAt(at).toISOString()).toBe("2026-12-08T08:00:00.000Z");
    expect(isVideoExpired(at, new Date("2026-12-08T07:59:59.000Z"))).toBe(false);
    expect(isVideoExpired(at, new Date("2026-12-08T08:00:00.000Z"))).toBe(true);
    expect(isVideoExpired("", new Date())).toBe(true);
  });
  it("names the saved file by date and container", () => {
    expect(videoFileName("2026-12-18T08:15:00", "video/mp4;codecs=avc1")).toBe("CupMaster-2026-12-18-0815.mp4");
    expect(videoFileName("2026-12-18T08:15:00", "video/webm")).toBe("CupMaster-2026-12-18-0815.webm");
    expect(videoFileName("bad", "video/mp4")).toBe("CupMaster-cup.mp4");
  });
});
