# TEST PLAN – ShopAssist (v0.2, 30/11/2026)

> Tài liệu sống: cập nhật cuối mỗi ngày. Chỉ ghi PASS khi đã có output thật; chưa chạy thì ghi CHƯA CHẠY.

## 1. Mục tiêu và phạm vi

**Mục tiêu:** kiểm thử backend search/retrieval cho FAQ bán hàng: đúng chức năng, bền khi có lỗi, và (từ ngày 3) chất lượng tìm kiếm đo được bằng số.

**Trong phạm vi hiện tại:** `GET /health`, `GET /faqs`, `POST /faqs`, tầng database (constraint), hàm thuần `normalize`/`tokenize` (`src/search/normalize.ts`), hàm thuần `levenshtein`/`similarity`/`scoreTokens` (`src/search/similarity.ts`).

**Sẽ thêm:** `/search` (ngày 3+), UI (ngày 4), chunking, semantic search, tìm bằng ảnh (nếu làm), upload FAQ CSV.

**Ngoài phạm vi:** kiểm thử tải lớn, bảo mật chuyên sâu, dữ liệu thật hoặc dữ liệu cá nhân.

## 2. Môi trường

| Mục | Giá trị |
|---|---|
| Hệ điều hành / shell | Windows, PowerShell 5.1 |
| Runtime | Node v26.13.1 (chạy thẳng `.ts`, không kiểm kiểu), TypeScript 6.0.3 |
| Backend | Express 5, `pg` (SQL thuần), zod 4 |
| Database | PostgreSQL 16 (Docker Compose), cổng máy 5433 |
| Server | `localhost:3000` |
| Công cụ test | `node:test` + `node:assert/strict` (`npm test`), `curl.exe`, `Invoke-RestMethod`, `psql`; Playwright (dự kiến ngày 6) |
| Kiểm kiểu | `npm run check` (tsc --noEmit) |

Lưu ý môi trường (dễ nhầm với bug): Docker Desktop phải chạy trước `docker compose up`; PowerShell 5.1 có thể bóc dấu ngoặc kép khi gửi JSON bằng `-d`, nên gửi bằng file (`--data-binary "@file.json"`); `Invoke-WebRequest` cần `-UseBasicParsing`.

## 3. Chiến lược kiểm thử

Chia hai tầng:

- **Tầng A – Validation và độ bền:** đúng/sai rõ ràng. Dùng equivalence partitioning và boundary value cho input; tắt DB thật để test lỗi hạ tầng; thử dữ liệu sai kiểu lúc chạy (`null`, `""`, `NaN`, số, chuỗi rất dài, emoji).
- **Tầng B – Chất lượng tìm kiếm:** đo bằng Hit@K, MRR, latency trên golden dataset cố định (bắt đầu từ ngày 3).

Nguyên tắc: mỗi lỗi thật ghi bug report ngay; sửa xong thêm regression test. Test hàm thuần: kỳ vọng gõ tay từ spec (không copy từ output của code), kèm property test và mutation check (cố tình làm hỏng code, xem test có fail không).

## 4. Giả định cần xác nhận

| # | Giả định | Hiện trạng |
|---|---|---|
| 1 | Tại ngưỡng điểm dùng `<` hay `<=` | Chưa chốt |
| 2 | Điểm có làm tròn 2 chữ số trước khi so ngưỡng không (0.67 làm tròn 1 chữ số thành 0.7 lọt ngưỡng 0.7, làm tròn 2 chữ số thì không) | Chưa chốt |
| 3 | Điểm ngoài [0,1] thì chuyển người | Đề xuất |
| 4 | Giới hạn query `/search` là 500 ký tự | Đề xuất (xem #15 về cách đếm) |
| 5 | Lỗi validation trả 400, không lộ stack trace | Đã xác nhận ở `/faqs` |
| 6 | Threshold cấu hình sai thì chuyển người | Đề xuất |
| 7 | Sai method trên route có sẵn: 404 hay 405 (405 chuẩn HTTP hơn) | Hiện: 404 |
| 8 | `category: ""`: 400 hay lưu NULL | Hiện: 400 |
| 9 | POST FAQ trùng `question`: chấp nhận hay 409 | Hiện: chấp nhận (cần quyết định trước ngày 12) |
| 10 | Trường thừa trong body: bỏ qua hay báo lỗi | Dự kiến bỏ qua, chưa kiểm |
| 11 | Query rỗng sau trim (`""`, `"   "`) trả 400 (ở validation, trước normalize); query có nội dung nhưng hết token sau normalize (`"😊"`, `"%%%"`) trả 200 + "không tìm thấy" | Đề xuất; chưa biết hành vi sản phẩm thật |
| 12 | Whitelist của `normalize` là `a-z`, `0-9`, `%`; ký tự khác thành khoảng trắng | Đã chốt 29/11 (lý do giữ `%`: FAQ khuyến mãi) |
| 13 | Token chỉ gồm `%` bị loại ở `tokenize` (hạn chế: `"giảm 50 %"` mất token `%`) | Đã chốt |
| 14 | Dấu `'` không giữ: `"don't"` thành `"don t"` | Đã chốt, ghi vào hạn chế đã biết |
| 15 | Giới hạn độ dài query đếm theo code point (`[...s].length`), khớp `char_length` của Postgres; zod `.max()` đếm UTF-16 nên phải đổi | Đã chốt, kiểm chứng ở TC_014 |
| 16 | Bản normalize tính lại mỗi lần, không lưu cột trong DB | Đã chốt |
| 17 | `similarity("", "")` = 1 (tránh chia cho 0) | Đã chốt |
| 18 | `scoreTokens` trả 0 khi query tokens rỗng hoặc FAQ tokens rỗng | Đã chốt |
| 19 | Token trùng trong query vẫn tính riêng (không loại trùng) | Đã chốt; xem lại nếu golden dataset cho thấy lệch |
| 20 | FAQ dài không bị phạt: FAQ dài lệch trọng tâm có thể hòa điểm 1.0 với FAQ ngắn đúng trọng tâm | Đã chấp nhận; TF-IDF/BM25 (ngày 4-6) giải quyết |
| 21 | Chưa xử lý riêng token ngắn (≤ 2 ký tự): dễ khớp bừa hoặc rớt ngưỡng chỉ vì sai 1 ký tự | Đã chấp nhận; đo bằng golden dataset rồi mới quyết |
| 22 | Không có transposition: `"tien"` vs `"tein"` = 0.5 (Damerau-Levenshtein sẽ cho 1 thao tác) | Đã chốt (giới hạn đã biết) |
| 23 | Điểm không làm tròn trong hàm; so ngưỡng ở tầng khác | Đã chốt |
| 24 | `normalize`/`tokenize` áp dụng cho field nào của FAQ: chỉ `question`, hay cả `answer` | Chưa chốt; thử `question + answer` như thí nghiệm đo bằng Hit@K ở ngày 4 |

## 5. Test case

### 5.1 Health check

| ID | Mô tả | Kỳ vọng | Trạng thái |
|---|---|---|---|
| TC_001 | `GET /health`, DB sống | 200, `{status:"ok", database:"up"}` | PASS |
| TC_002 | `GET /health`, DB tắt | 503 `SERVICE_UNAVAILABLE`; không lộ stack trace, mã lỗi nội bộ, chuỗi kết nối | PASS |
| TC_003 | DB bật lại | 200, không cần restart server, không kẹt lỗi cũ | PASS |
| TC_004 | `POST /health` | 404 `NOT_FOUND` (xem giả định #7) | PASS (404) |
| TC_005 | Response `/health` không lộ mật khẩu/connection string/token | Chỉ có `status`, `database` | PASS |

### 5.2 FAQ API

| ID | Mô tả | Kỳ vọng | Trạng thái |
|---|---|---|---|
| TC_006 | `POST /faqs` hợp lệ, có khoảng trắng đầu/cuối | 201, `question`/`answer`/`category` đã trim | PASS (quan sát qua dòng id 10, 11 do bộ test của agent tạo) |
| TC_007 | `question` toàn dấu cách, thiếu `answer` | 400 `VALIDATION_ERROR`, lỗi theo từng trường | PASS |
| TC_008 | JSON hỏng cú pháp | 400 `INVALID_JSON` | PASS |
| TC_009 | `question` 501 ký tự | 400 | PASS |
| TC_010 | `category: ""` | 400 (giả định #8) | PASS |
| TC_011 | POST không body | 400, message tiếng Việt nhất quán | FAIL (BUG-002) |
| TC_012 | `GET /faqs` khi DB tắt | 503 | PASS |
| TC_013 | Seed chạy lại | `inserted 0/9`, count vẫn 9 | PASS |
| TC_014 | `question` đúng 500 ký tự; 500 emoji | 201 cho 500 ký tự. 500 emoji: `"😊".length` = 2 (đã thấy output) nên 500 emoji = 1000 code unit; sau khi đổi sang đếm code point (giả định #15) kỳ vọng 201; ghi lại kết quả trước và sau khi đổi | CHƯA CHẠY |
| TC_015 | Payload > 100KB | 413 `PAYLOAD_TOO_LARGE` | CHƯA CHẠY (chưa có output) |
| TC_016 | Trường thừa (`id: 999`) | Ghi lại hành vi (giả định #10) | CHƯA CHẠY |
| TC_017 | POST hai lần cùng `question` | Ghi lại hành vi | PASS theo quan sát (FINDING-003) |

### 5.3 Ràng buộc database

| ID | Mô tả | Kỳ vọng | Trạng thái |
|---|---|---|---|
| TC_018 | `messages.confidence` = `NaN`, `Infinity` | DB chặn (vi phạm CHECK) | PASS |
| TC_019 | `confidence` = `1.7`, `-0.3` | DB chặn | CHƯA có output |
| TC_020 | `confidence` = `-Infinity` | DB chặn | CHƯA CHẠY |
| TC_021 | Server sống sót khi DB tắt (`pool.on('error')`) | Process không thoát | PASS gián tiếp (vẫn trả 503); chưa thấy log trực tiếp |

### 5.4 Validator đã làm ở ngày 1 (thư mục `ts-learning`)

| ID | Mô tả | Kỳ vọng | Trạng thái |
|---|---|---|---|
| TC_022 | `needsHuman("abc")` | `true` (chuyển người) | BUG-001: bản cũ trả `false`; bản viết lại báo đã sửa, chưa xác minh bằng output |

### 5.5 `normalize` và `tokenize` (`src/search/normalize.test.ts`)

Mỗi case kiểm cả `normalize` lẫn `tokenize`. Kỳ vọng gõ tay từ spec. Case 1 và 2 dùng escape `\u` để editor không tự chuẩn hoá Unicode. Output thật: `npm test` ngày 30/11/2026, 17 test pass.

| ID | Input | `normalize` | `tokenize` | Kiểm tra gì | Trạng thái |
|---|---|---|---|---|---|
| TC_023 | `"\u00e9"` (NFC) | `"e"` | `["e"]` | NFC | PASS |
| TC_024 | `"e\u0301"` (NFD) | `"e"` | `["e"]` | NFD cho cùng kết quả với TC_023 | PASS |
| TC_025 | `"Đổi  size"` | `"doi size"` | `["doi","size"]` | `Đ` hoa, khoảng trắng đôi | PASS |
| TC_026 | `"ĐỔI TRẢ"` | `"doi tra"` | `["doi","tra"]` | lowercase trước, map `đ` sau | PASS |
| TC_027 | `"  địa    chỉ "` | `"dia chi"` | `["dia","chi"]` | khoảng trắng đầu/giữa/cuối | PASS |
| TC_028 | `"đổi/trả"` | `"doi tra"` | `["doi","tra"]` | `/` thành khoảng trắng | PASS |
| TC_029 | `"e-mail"` | `"e mail"` | `["e","mail"]` | `-` thành khoảng trắng | PASS |
| TC_030 | `"don't"` | `"don t"` | `["don","t"]` | `'` không xử lý riêng (giả định #14) | PASS |
| TC_031 | `"giảm 50%"` | `"giam 50%"` | `["giam","50%"]` | `%` được giữ | PASS |
| TC_032 | `"thanh toán 😊"` | `"thanh toan"` | `["thanh","toan"]` | emoji bị loại | PASS |
| TC_033 | `"😊"` | `""` | `[]` | hết nội dung, không throw | PASS |
| TC_034 | `"%%%"` | `"%%%"` | `[]` | token toàn `%` bị loại (giả định #13) | PASS |
| TC_035 | `"   "` | `""` | `[]` | gọi trực tiếp vẫn không lỗi | PASS |
| TC_036 | `""` | `""` | `[]` | chuỗi rỗng | PASS |
| TC_037 | `"退款"` | `""` | `[]` | chữ không phải Latin | PASS |
| TC_038 | `"Ăn Ấm Ê Ô Ơ Ư"` | `"an am e o o u"` | `["an","am","e","o","o","u"]` | các nguyên âm có dấu mũ/móc/breve; chữ hoa hai dấu | PASS |
| TC_039 | property: `normalize(normalize(x)) === normalize(x)` cho mọi input trên | luôn đúng | n/a | idempotent | PASS |

Thí nghiệm hỗ trợ (có output thật): `"\u00e9"` và `"e\u0301"` in giống nhau nhưng `===` ra `false`, `.length` là 1 và 2; `"😊".length` là 2; NFD length: `ă â ê ô ơ ư` là 2, `ế` là 3, `đ` là 1 (chỉ `đ` không tách được).

### 5.6 `levenshtein`, `similarity`, `scoreTokens` (`src/search/similarity.test.ts`)

Kỳ vọng gõ tay; số thực so bằng sai số `1e-9`. Output thật: `npm test` ngày 30/11/2026, 47 test pass (cùng file với 5.5).

**`levenshtein`**

| ID | a | b | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| TC_040 | `""` | `""` | 0 | PASS |
| TC_041 | `"abc"` | `"abc"` | 0 | PASS |
| TC_042 | `"cat"` | `"cut"` | 1 | PASS |
| TC_043 | `"hoan"` | `"hoang"` | 1 | PASS |
| TC_044 | `"an"` | `"ban"` | 1 | PASS |
| TC_045 | `"abc"` | `"xyz"` | 3 | PASS |
| TC_046 | `"ab"` | `"xyzw"` | 4 | PASS |
| TC_047 | `"tien"` | `"tein"` | 2 (không có transposition) | PASS |
| TC_048 | `""` | `"abc"` | 3 | PASS |
| TC_049 | `"abc"` | `""` | 3 | PASS |
| TC_050 | `"kitten"` | `"sitting"` | 3 | PASS |

**`similarity`**

| ID | a | b | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| TC_051 | `"abc"` | `"abc"` | 1 | PASS |
| TC_052 | `"cat"` | `"cut"` | 2/3 | PASS |
| TC_053 | `"a"` | `"b"` | 0 | PASS |
| TC_054 | `"tien"` | `"tein"` | 0.5 | PASS |
| TC_055 | `"hoan"` | `"hoang"` | 0.8 | PASS |
| TC_056 | `""` | `""` | 1 (giả định #17) | PASS |
| TC_057 | `"a"` | `"abcdefgh"` | 0.125 | PASS |

**`scoreTokens`**

| ID | Query | FAQ | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| TC_058 | `["doi","tra"]` | `["chinh","sach","doi","tra","hang"]` | 1 | PASS |
| TC_059 | `["doi","tra"]` | `["thanh","toan","khi","nhan","hang"]` | (1/3 + 1/2) / 2 ≈ 0.41667 | PASS |
| TC_060 | `["hoan","tein"]` | `["chinh","sach","hoan","tien","nhu","the","nao"]` | 0.75 | PASS |
| TC_061 | `[]` | `["doi"]` | 0 | PASS |
| TC_062 | `["doi"]` | `[]` | 0 | PASS |
| TC_063 | `[]` | `[]` | 0 | PASS |
| TC_064 | `["doi","doi"]` | `["doi"]` | 1 (giả định #19) | PASS |
| TC_065 | `["zzz"]` | `["abc"]` | 0 | PASS |
| TC_066 | `["a"]` | `["an","anh"]` | 0.5 | PASS |

**Property test**

| ID | Property | Trạng thái |
|---|---|---|
| TC_067 | `levenshtein(a, b) === levenshtein(b, a)` | PASS |
| TC_068 | `similarity` luôn hữu hạn và nằm trong [0, 1] | PASS |
| TC_069 | `scoreTokens` không đổi khi đổi thứ tự `faqTokens` | PASS |

### 5.7 Mutation check (kiểm tra bản thân bộ test)

Cố tình làm hỏng code, chạy `npm test`, đếm test fail, hoàn tác bằng `git checkout`.

| Mutation | Kỳ vọng | Thực tế (output thật) | Kết luận |
|---|---|---|---|
| `normalize`: đổi `đ`→`d` thành `đ`→`x` | case 3, 4, 5, 6 fail | fail đúng các case có `đ` (output: `'xoi size'`, `'xia chi'`...) | test bảo vệ logic `đ` |
| `normalize`: xoá `.toLowerCase()` | case 3, 4 fail | output chỉ ghi nhận case 4 (`''`) và một case `Đổi  size` ra `'oi size'`; chưa đếm đủ | CHƯA CHẠY lại để đếm |
| `similarity`: `max(len)` đổi thành `a.length` | chỉ case 18 fail | 5 fail: case 16 (0.75), 18 (-6), 20 (0.333), 27 (0), property [0,1] (-1) | test bảo vệ tốt hơn dự đoán |
| `scoreTokens`: "lấy cao nhất" đổi thành "lấy thấp nhất" (`best = 1`, `s < best`) | case 19, 20, 21 fail | 4 fail: 19, 20, 21, 27 | test bảo vệ logic chọn token tốt nhất |

## 6. Tiêu chí vào/ra

- **Vào:** Docker chạy, DB healthy, migrate xong, seed 9 FAQ.
- **Ra mỗi ngày:** `npm run check` sạch; test case của ngày đã chạy và ghi trạng thái; mỗi bug mới có bug report; mỗi bug đã sửa có regression test.

## 7. Rủi ro

1. Bộ test của agent ghi vào DB thật và dọn không triệt để (đã xảy ra: 2 dòng thừa, id 10 và 11). Test automation cần dữ liệu riêng hoặc dọn đầu/cuối mỗi lần chạy. Quy tắc này đã ghi trong `AGENTS.md`.
2. Node không kiểm kiểu lúc chạy: lỗi kiểu lọt nếu quên `npm run check` trước commit.
3. Giả định chưa xác nhận (mục 4) làm kỳ vọng thay đổi: ghi rõ giả định trong từng test case.
4. Nhầm lỗi môi trường với bug (Docker Desktop chưa chạy, PowerShell bóc dấu ngoặc kép).
5. `errors.ts` nhận diện lỗi DB một phần bằng chuỗi trong thông báo (`"timeout expired"`, `"Connection terminated unexpectedly"`): phụ thuộc phiên bản `pg`, xem lại khi nâng cấp.
6. `migrate.ts` dùng `IF NOT EXISTS`: sửa cột trong `001_init.sql` sẽ bị bỏ qua im lặng với bảng đã có.
7. `normalize` phải áp dụng giống hệt cho FAQ và query. Nếu một bên bỏ sót, search kém đi mà không báo lỗi; chỉ golden dataset (có nhóm câu không dấu) bắt được.
8. Test hàm thuần pass chưa nói gì về chất lượng tìm kiếm: chưa có golden dataset, chưa có số Hit@K/MRR.

## 8. Danh sách bug và phát hiện

| ID | Tiêu đề | Severity | Trạng thái |
|---|---|---|---|
| BUG-001 | `needsHuman("abc")` trả `false`, lọt cổng | Trung bình | Báo đã sửa + regression test, chưa xác minh bằng output |
| BUG-002 | `POST /faqs` không body trả message tiếng Anh của thư viện | Thấp | Mở |
| FINDING-003 | FAQ trùng `question` được chấp nhận (không có UNIQUE) | Chưa phân loại | Cần quyết định |
| FINDING-004 | Header `X-Powered-By: Express` lộ công nghệ | Thấp | Sửa ở ngày 13 (`app.disable("x-powered-by")`) |
| FINDING-005 | Lỗi timeout kết nối pg ở `POST /search` trả 500 thay vì 503 (`errors.ts` không nhận ra) | Trung bình | Chấp nhận tạm (quyết định 30/11), chưa sửa `errors.ts` |

### Bug report: BUG-002

- **Title:** `POST /faqs` không có body trả message tiếng Anh của thư viện
- **Environment:** Node v26.13.1, Express 5.3, zod 4.6.7, `localhost:3000`, commit `feat: faqs endpoints, seed`
- **Preconditions:** server chạy, DB sống
- **Steps:** `curl.exe -i -X POST http://localhost:3000/faqs`
- **Expected:** 400 `VALIDATION_ERROR`, message tiếng Việt như các lỗi khác (ví dụ "Body không được để trống")
- **Actual:** 400, `details[0].message` = `"Invalid input: expected object, received undefined"`
- **Severity / Priority:** Thấp / Thấp
- **Evidence:** output `curl.exe` ngày 28/11/2026 lúc 21:21

### Finding report: FINDING-005

- **Title:** Lỗi timeout kết nối `pg` ở `POST /search` trả 500 thay vì 503
- **Environment:** Node v26.13.1, Express 5.3, `pg`/`pg-pool` (`connectionTimeoutMillis: 3000` trong `src/db.ts`), `src/errors.ts` chưa sửa
- **Preconditions:** server dựng bằng `createApp()`; DB nhận kết nối TCP nhưng không trả lời (chế độ `timeout`), hoặc port đóng (chế độ đối chứng `refused`)
- **Steps:** script thí nghiệm `finding005.ts` (thư mục scratch, không nằm trong repo): (1) `timeout`: `net.createServer(() => {})` trên `127.0.0.1` port ngẫu nhiên, trỏ `DATABASE_URL` vào đó, `POST /search` `{"query":"đổi trả"}`; (2) `refused`: `DATABASE_URL=postgresql://u:p@127.0.0.1:1/x`, cùng request
- **Expected:** cả hai trả 503 `SERVICE_UNAVAILABLE`, message `"Cơ sở dữ liệu hiện không khả dụng"`
- **Actual:** `timeout` trả 500 `INTERNAL_SERVER_ERROR` (`"Đã xảy ra lỗi hệ thống"`); log server: `Error: Connection terminated due to connection timeout` với `[cause]: Error: Connection terminated unexpectedly`. `isDbUnavailableError` chỉ so message ngoài cùng (`"timeout expired"`, `"Connection terminated unexpectedly"`), không xét `err.cause`, nên rơi xuống nhánh 500. `refused` trả 503 đúng (`code: 'ECONNREFUSED'`).
- **Severity / Priority:** Trung bình / Thấp (chấp nhận tạm theo quyết định 30/11/2026)
- **Evidence:** output thí nghiệm ngày 30/11/2026: `MODE=timeout STATUS=500 BODY={"error":{"code":"INTERNAL_SERVER_ERROR","message":"Đã xảy ra lỗi hệ thống"}}` và `MODE=refused STATUS=503 BODY={"error":{"code":"SERVICE_UNAVAILABLE","message":"Cơ sở dữ liệu hiện không khả dụng"}}`
- **Ghi chú:** xác nhận rủi ro #5 ở mục 7. Hướng sửa (chưa làm): xét thêm `err.cause` hoặc message `"connection timeout"`; khi sửa thì thêm regression test.    

## 9. Hạn chế đã biết (đưa vào README khi có; hiện dự án chưa có file README)

- `normalize` chỉ giữ `a-z`, `0-9`, `%`: emoji, dấu câu, chữ không phải Latin bị loại; `'` bị loại (`"don't"` thành `"don t"`); `"giảm 50 %"` (có dấu cách) mất token `%`.
- Bỏ dấu làm mất thông tin (`hỏi` và `hồi` thành một); đây là trade-off để khách gõ không dấu vẫn tìm được.
- Tách token theo khoảng trắng (âm tiết): từ ghép như "đổi trả" bị tách; không làm word segmentation trong MVP.
- Levenshtein chuẩn không có transposition: `"tein"` vs `"tien"` chỉ 0.5.
- Điểm là độ giống về ký tự, không phải xác suất đúng.
- FAQ dài không bị phạt; token ngắn dễ khớp bừa (giả định #20, #21).

## 10. Ghi chú kỹ thuật (không phải bug)

- `updated_at` không tự cập nhật; phải gán tường minh khi có chức năng sửa FAQ (ngày 10).
- Mật khẩu dev trong `docker-compose.yml` không được dùng khi deploy.
- Đổi `POSTGRES_PASSWORD` không đổi mật khẩu của DB đã tạo; cần `docker compose down -v` (xoá dữ liệu).
- Dùng số nguyên để so ngưỡng sát biên (ví dụ `d * 10 <= m * 3` thay cho `1 - d/m >= 0.7`) để tránh sai số số thực; chưa chạy thực nghiệm.

## 11. Việc còn nợ (nhỏ)

- Chạy `"".split(" ")` và dán output (kỳ vọng `[""]`, lý do `tokenize` cần nhánh trả `[]` khi chuỗi rỗng).
- Mutation xoá `toLowerCase()`: chạy lại và đếm số case fail.
- Chạy `console.log(1 - 3/10)` và so sánh số nguyên; câu hỏi `EPS = 0.1` (còn bắt được mutation không?).
- Còn mở: BUG-001 (xác minh), BUG-002, FINDING-003, FINDING-004, FINDING-005, TC_014, TC_015, TC_016, TC_019, TC_020.
