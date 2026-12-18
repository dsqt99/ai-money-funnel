# HON-89 — Test plan & báo cáo kiểm thử (trang chủ + admin HHTech)

**Build thử:** `origin/feat/hon-88-sources-table` (PR #2) + `origin/feat/hon-87-home-pricing-footer` (PR #3), merge sạch, không xung đột.
**Môi trường:** Chromium 159 (Playwright 1.x, headless), Linux; `ADMIN_API_KEY=… DATA_DIR=tmp PORT=… node web/server.mjs`.
**Giới hạn:** không đọc được `ba-spec` (HON-85) / `ui-spec` (HON-86) (issue_not_visible với QA). Tiêu chí lấy từ mô tả task HON-89, mô tả PR #2/#3 và đề bài. Cần BA gửi lại spec để đối chiếu cuối. Không chạy: Safari/Firefox, thiết bị thật, PWA (repo này không có PWA), kiểm thử tải.

## Test case & kết quả (tự động: `tests/e2e/smoke.mjs`, 12 test)
| ID | Tiêu chí | Kết quả |
|---|---|---|
| TC-HOME-1440/768/390 | Trang chủ không cuộn ngang, 4 thẻ giá, 5 thẻ dự án, footer, 0 lỗi console | **PASS** |
| TC-ADMIN-1440/768 | Login + bảng nguồn không cuộn ngang, 0 lỗi console | **PASS** |
| TC-ADMIN-390 | Login không cuộn ngang | **FAIL** (BUG-03, P2, có từ HON-84) |
| TC-ADMIN-AUTH | Sai key báo lỗi; đúng key vào; đăng xuất | PASS |
| TC-ADMIN-TABS | Chuyển đủ 4 tab, aria-selected đúng | PASS |
| TC-SRC | Lọc link (linked/missing), lọc nhóm, tìm kiếm + trạng thái rỗng, sắp xếp + aria-sort, Sửa (điền đúng dữ liệu, lưu cập nhật hoa hồng) | PASS |
| TC-SRC-Esc | Modal Sửa đóng bằng Esc | **FAIL** (BUG-01, P1) |
| TC-SRC-Del | Xóa nguồn | PASS về chức năng; **không có xác nhận** (BUG-02, P2) |
| TC-A11Y | Tab tới phần tử có focus nhìn thấy; dialog liên hệ (trang chủ) trả focus về nút đã bấm | PASS |
| TC-A11Y-modal-admin | Focus chuyển vào modal Sửa khi mở / trả về nút Sửa khi đóng / giữ focus trong modal | **FAIL** (BUG-01) — xác minh bằng probe: focus vẫn ở nút "Sửa" sau khi mở; sau khi đóng focus ở nút Hủy (đã ẩn) |
| TC-MOTION | `prefers-reduced-motion: reduce` → không còn animation/transition >50ms trên reveal/price/project card | PASS |
| TC-LEAD | CTA Starter Kit → form → `POST /api/lead` 201 (BUG-01 cũ của Long đã sửa) | PASS |

Kết quả chạy: **10 PASS / 2 FAIL** (hai FAIL ở trên, chạy lại ổn định).

## Bug
- **BUG-01 (P1) — Modal "Sửa nguồn" (admin, PR #2/HON-88) thiếu hỗ trợ bàn phím.** Bước: đăng nhập → tab 01 → bấm Sửa trên một dòng → (a) nhấn Esc; (b) xem `document.activeElement`. Mong đợi: Esc đóng; focus vào modal khi mở (trường đầu/tiêu đề), giữ trong modal (Tab), trả về nút Sửa khi đóng. Thực tế: Esc không đóng; focus ở lại nút Sửa phía sau backdrop; sau đóng focus rơi vào nút đã ẩn. `web/public/admin.js` `openEditModal/closeEditModal` không có xử lý. Gợi ý: dùng `<dialog>.showModal()` như `#contact-dialog` hoặc thêm keydown + focus trap + lưu/trả focus.
- **BUG-02 (P2) — Nút Xóa nguồn xóa ngay, không xác nhận** (hành động không hoàn tác; hành vi cũ trên main nhưng bảng mới đặt nút Xóa sát nút Sửa). Gợi ý: confirm hoặc undo toast.
- **BUG-03 (P2) — Màn hình đăng nhập admin ở 390px có `scrollWidth` 405 > 390** do `.auth-gate::before` (glow 420px, `admin-v2.css:112`) không bị clip; có từ HON-84 đã merge, không do hai PR. Khắc phục: `.auth-gate{overflow:clip}` hoặc `width:min(420px,100%)`. (Trong ngữ cảnh mobile thật trang vẫn không cuộn được nhưng chỉ số vượt viewport.)
- Ghi nhận (không phải bug): PR #3 chọn hiển thị `#projects` (theo BA) trái với UI spec (ẩn đến khi có dự án thật) — cần CTO quyết định; PR #2 chưa có ảnh trước/sau bản mobile của modal.

## Chạy lại
`cd tests/e2e && npm i && npx playwright install chromium && npm test` (đặt `SHOT_DIR=…` để lưu ảnh). Không thêm dependency vào server. Ảnh mẫu: `docs/hon-89/`.


## Kết quả xác nhận lại sau khi sửa (PR #5, HON-90)

Chạy trên bản merge thử `#5 + #2 + #3 + test` (Chromium, Playwright): **12 PASS / 0 FAIL**.

| Bug | Kết quả |
|---|---|
| BUG-01 (P1) modal Sửa: focus vào modal, giữ focus (12 lần Tab), Esc đóng, trả focus về nút Sửa | **ĐÃ SỬA — PASS** |
| BUG-02 (P2) Xóa nguồn: có `confirm`; Hủy giữ nguyên dòng, OK mới xóa | **ĐÃ SỬA — PASS** |
| BUG-03 (P2) login admin 390px không còn tràn (`scrollWidth` ≤ viewport) | **ĐÃ SỬA — PASS** |

Chưa kiểm tra: Safari/Firefox, thiết bị thật; spec BA/UI (HON-85/86) vẫn không đọc được nên đối chiếu theo mô tả task + PR.
