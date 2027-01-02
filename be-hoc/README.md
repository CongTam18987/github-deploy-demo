# Bé Ham Học

App học chữ, số và từ vựng cho bé 3-5 tuổi. Thiết kế: `../docs/superpowers/specs/2027-01-02-be-ham-hoc-design.md`.

```
npm install
npm run dev      # mở bằng iPhone cùng Wi-Fi theo địa chỉ "Network"
npm test         # test logic và nội dung
npm run build && npm run e2e   # chơi thử tự động bằng cảm ứng, ảnh lưu ở .shots/
npm run pages    # build vào ../be-ham-hoc để đưa lên GitHub Pages
```

## Thêm một chữ (không sửa code)
1. `src/content/glyphs.json`: các nét theo thứ tự viết, khung 100 x 120, nét bắt đầu ở điểm đặt bút.
2. `src/content/letters.json`: âm đọc, từ ví dụ, tên hình, màu.
3. `src/pictures/<tên hình>.svg`.
4. `npm test` sẽ báo nếu thiếu nét hoặc thiếu hình.

## Thay giọng máy bằng giọng thu âm
Bỏ file mp3 vào `public/audio/vi/` (hoặc `en/`) rồi build lại. Câu nào chưa có file thì máy đọc tạm.
- Câu hướng dẫn: tên file là mã trong `src/content/voice.json`, ví dụ `trace-start.mp3`.
- Âm của chữ: `letter-<id>.mp3`, ví dụ `letter-vi-b.mp3`. Từ ví dụ: `word-<tên hình>.mp3`, ví dụ `word-bo.mp3`.
- Hiệu ứng: `public/audio/sfx/` với tên `tap`, `stroke`, `nudge`, `star`, `win`.
