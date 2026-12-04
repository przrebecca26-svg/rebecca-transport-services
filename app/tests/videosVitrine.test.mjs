// TESTS VIDÉOS DES VITRINES PAR LIEN (4 déc. 2026, 17 h 50)
import { test, egal, vrai, section } from "./outils.mjs";
import { lireVideo, lireVideos, MAX_VIDEOS } from "../src/pricing/videosVitrine.js";
import { normaliserPage, CHAMPS_PRO } from "../src/pricing/pagesPro.js";

section("Vidéos des vitrines (liens gratuits)");
test("YouTube, Shorts, youtu.be", () => {
  egal(lireVideo("https://www.youtube.com/watch?v=dQw4w9WgXcQ").embed, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  egal(lireVideo("https://youtu.be/dQw4w9WgXcQ?si=abc").embed, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  vrai(lireVideo("https://youtube.com/shorts/dQw4w9WgXcQ").vertical);
});
test("Instagram reel, TikTok, Vimeo, Facebook", () => {
  egal(lireVideo("https://www.instagram.com/reel/C1a2b3c4d5/?igsh=xyz").embed, "https://www.instagram.com/reel/C1a2b3c4d5/embed");
  egal(lireVideo("https://www.instagram.com/reels/C1a2b3c4d5/").embed, "https://www.instagram.com/reel/C1a2b3c4d5/embed");
  egal(lireVideo("https://www.tiktok.com/@lola/video/7312345678901234567").embed, "https://www.tiktok.com/embed/v2/7312345678901234567");
  egal(lireVideo("https://vm.tiktok.com/ZMabc/"), null);
  egal(lireVideo("https://vimeo.com/123456789").embed, "https://player.vimeo.com/video/123456789");
  vrai(lireVideo("https://www.facebook.com/lola/videos/123456789/").embed.startsWith("https://www.facebook.com/plugins/video.php"));
  egal(lireVideo("https://fb.watch/abc123/").embed, "");
});
test("liens refusés", () => {
  egal(lireVideo("http://youtube.com/watch?v=dQw4w9WgXcQ"), null);
  egal(lireVideo("https://www.instagram.com/lola/"), null);
  egal(lireVideo("https://exemple.com/video.mp4"), null);
  egal(lireVideo("javascript:alert(1)"), null);
});
test("page : vidéos gardées, au plus " + MAX_VIDEOS, () => {
  const l = Array.from({ length: 8 }, () => ({ url: "https://youtu.be/dQw4w9WgXcQ", legende: "Pose" }));
  egal(lireVideos(l).length, MAX_VIDEOS);
  egal(normaliserPage({ videos: [{ url: "https://youtu.be/dQw4w9WgXcQ" }, { url: "https://exemple.com/x" }] }).videos.length, 1);
  vrai(CHAMPS_PRO.includes("videos"));
});
