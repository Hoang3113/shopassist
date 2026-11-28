import { closePool, pool } from "./db.ts";

interface SeedFaq {
  question: string;
  answer: string;
  category: string;
}

const sampleFaqs: readonly SeedFaq[] = [
  {
    question: "Chính sách đổi trả hàng áp dụng trong bao lâu?",
    answer:
      "Khách hàng được đổi hoặc trả hàng trong vòng 7 ngày kể từ ngày nhận hàng nếu sản phẩm còn nguyên tem mác, chưa qua sử dụng và còn đầy đủ phụ kiện đi kèm.",
    category: "doi-tra",
  },
  {
    question: "Thời gian hoàn tiền sau khi trả hàng là bao lâu?",
    answer:
      "Sau khi shop nhận lại và kiểm tra sản phẩm đạt điều kiện đổi trả, tiền sẽ được hoàn về tài khoản ngân hàng hoặc ví điện tử của khách trong vòng 3 đến 5 ngày làm việc.",
    category: "doi-tra",
  },
  {
    question: "Thời gian giao hàng mất bao lâu?",
    answer:
      "Đơn hàng nội thành được giao trong 1 đến 2 ngày làm việc. Đơn hàng đi các tỉnh thành khác được giao trong 3 đến 5 ngày làm việc, không tính Chủ nhật và ngày lễ.",
    category: "van-chuyen",
  },
  {
    question: "Phí vận chuyển được tính như thế nào và khi nào được miễn phí?",
    answer:
      "Phí vận chuyển tiêu chuẩn là 25.000đ nội thành và 35.000đ toàn quốc. Shop miễn phí vận chuyển cho đơn hàng có giá trị từ 500.000đ trở lên.",
    category: "van-chuyen",
  },
  {
    question: "Sản phẩm được bảo hành trong bao lâu và phạm vi bảo hành gồm những gì?",
    answer:
      "Sản phẩm chính hãng được bảo hành 12 tháng đối với các lỗi kỹ thuật từ nhà sản xuất. Khách hàng chỉ cần cung cấp mã đơn hàng hoặc phiếu bảo hành khi gửi yêu cầu.",
    category: "bao-hanh",
  },
  {
    question: "Những trường hợp nào không được áp dụng bảo hành?",
    answer:
      "Shop không bảo hành đối với sản phẩm hư hỏng do rơi vỡ, va đập mạnh, vào nước, tự ý tháo lắp sửa chữa bên ngoài hoặc đã hết thời hạn bảo hành ghi trên đơn hàng.",
    category: "bao-hanh",
  },
  {
    question: "Shop hỗ trợ những hình thức thanh toán nào?",
    answer:
      "Shop hỗ trợ thanh toán tiền mặt khi nhận hàng (COD), chuyển khoản ngân hàng qua mã QR và thanh toán qua ví điện tử (MoMo, ZaloPay, VNPay).",
    category: "thanh-toan",
  },
  {
    question: "Tôi có được kiểm tra hàng trước khi thanh toán không?",
    answer:
      "Có. Khách hàng được mở gói hàng để kiểm tra đúng mẫu mã, số lượng và tình trạng ngoại quan trước khi thanh toán cho đơn vị vận chuyển, nhưng không dùng thử sản phẩm.",
    category: "ho-tro",
  },
  {
    question: "Shop có hỗ trợ xuất hóa đơn VAT không?",
    answer:
      "Có. Khách hàng cần xuất hóa đơn VAT vui lòng gửi thông tin tên công ty, mã số thuế, địa chỉ và email nhận hóa đơn trong vòng 24 giờ kể từ lúc đặt hàng; hóa đơn điện tử sẽ được gửi sau khi đơn hàng hoàn tất.",
    category: "ho-tro",
  },
];

const client = await pool.connect();
try {
  await client.query("BEGIN");
  let inserted = 0;

  for (const faq of sampleFaqs) {
    const result = await client.query(
      `INSERT INTO faqs (question, answer, category)
       SELECT $1::text, $2::text, $3::text
       WHERE NOT EXISTS (
         SELECT 1 FROM faqs WHERE question = $1::text
       )`,
      [faq.question, faq.answer, faq.category],
    );
    inserted += result.rowCount ?? 0;
  }

  await client.query("COMMIT");
  console.log(`Seed completed: inserted ${inserted}/${sampleFaqs.length} FAQs`);
} catch (err) {
  await client.query("ROLLBACK");
  console.error("Seed failed:", err);
  process.exitCode = 1;
} finally {
  client.release();
  await closePool();
}
