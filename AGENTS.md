Khi bắt đầu, hãy mở đầu câu trả lời bằng chữ "ĐÃ ĐỌC AGENTS.md"
# ShopAssist: quy ước cho agent

## Môi trường
- Node v26 chạy thẳng .ts (không kiểm kiểu lúc chạy), TypeScript 6.0.3.
  KHÔNG nâng lên TypeScript 7.
- tsconfig: strict, erasableSyntaxOnly, verbatimModuleSyntax,
  allowImportingTsExtensions. Import nội bộ dùng đuôi .ts.
- Express 5, pg (SQL thuần, parameterized), zod 4. Không ORM.
- PostgreSQL trong Docker Compose, cổng máy 5433.
- Shell của người dùng là PowerShell 5.1.

## Quy tắc làm việc
- Giai đoạn 1 luôn là PLAN, chưa viết code. Chờ người dùng duyệt.
- KHÔNG thêm dependency khi chưa được duyệt.
- KHÔNG sửa file ngoài phạm vi nhiệm vụ (kể cả package.json) khi chưa hỏi.
- Trước khi báo xong: chạy `npm run check` và `npm test`,
  dán output thật. Không báo "xong" nếu chưa có output.

## Kiểm thử
- Test dùng node:test + node:assert/strict.
- Test KHÔNG ghi vào DB thật. Nếu cần DB, dùng dữ liệu riêng và dọn
  ở đầu/cuối mỗi lần chạy.
- Giá trị kỳ vọng gõ tay từ spec, không copy từ output của code.

## Dự án
- Mục tiêu: search/retrieval cho FAQ bán hàng (tiếng Việt).
- Chưa dùng LLM, chưa gọi API trả phí. (Có thể tư vấn nếu thấy phù hợp)
- normalize/tokenize: xem src/search/normalize.ts (cùng một hàm cho
  FAQ và query).