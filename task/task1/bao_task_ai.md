# Nhiệm vụ: UI hiển thị thông tin thực thể

> Tài liệu này mô tả phạm vi công việc cho phần **UI hiển thị thông tin khi click vào Unit / Building / Resource**.
> Tham khảo thêm `README.md` để nắm cấu trúc project và các thông số có sẵn của từng entity.

---

## 0. Ràng buộc chung

- Toàn bộ UI phải được triển khai thành **các hàm tạo UI riêng biệt**.
- **Không** tích hợp trực tiếp UI vào `Entity`, `Unit`, `Building`... và **không** chỉnh sửa sự kiện `onClick`.
- Hàm tạo UI cần hiển thị thông số nào thì **nhận đủ tham số** cho thông số đó.
- Việc nối UI vào logic click sẽ làm ở giai đoạn sau, **không thuộc nhiệm vụ này**.
- Trong lúc chờ tích hợp, cứ test các hàm bằng **tham số ngẫu nhiên**.

---

## 1. Asset

Có thể dùng asset ở 2 folder sau, tùy từng phần cho hợp lý:

| Thư mục | Nội dung |
|---|---|
| `public/assets/ui elements/` | Banner, thanh bar, button, avatar, icon, ribbon, paper, wood table... |
| `public/assets/ui/` | Banner, button, icon (regular/hover/pressed/disable), pointer, ribbon... |

- Icon của từng loại thực thể có thể tìm trong các folder asset tương ứng với loại thực thể đó.

---

## 2. UI cho Unit

Khi click vào một Unit, hiển thị các thông số:

| Thông số | Bắt buộc |
|---|---|
| HP (hiện tại / tối đa) | Có |
| Damage | Có |
| Speed | Có |
| Attack range | Có |
| Attack delay | Có |

- Có thể làm thêm **tên, icon...** để giao diện đẹp hơn (không bắt buộc).

---

## 3. UI cho Building

### 3.1. Thông số building

Khi click vào một Building, hiển thị các thông số của building, tối thiểu gồm:

| Thông số | Bắt buộc |
|---|---|
| HP (hiện tại / tối đa) | Có |
| Các thông số khác của building | Tùy thiết kế |

### 3.2. Tab chọn unit để sinh ra

- Áp dụng cho building có khả năng sinh unit (ví dụ: `Archery`, `Barracks`...).
- Building loại này có thêm **một tab để chọn unit sinh ra**.
- Trong tab này, mỗi unit hiển thị:
  - các thông số cơ bản giống phần **UI cho Unit** ở trên (HP, damage, speed, attack range, attack delay),
  - thêm **capacity**,
  - thêm **tài nguyên cần để sinh unit**: meat, gold, wood.

### 3.3. Thông báo khi không thể sinh unit

- Nếu **không thể sinh unit** (thiếu capacity, gold, meat hoặc wood), hiển thị thông báo để player biết.
- Thông báo cần nêu rõ **lý do** không thể sinh (ví dụ: thiếu capacity / thiếu gold / thiếu meat / thiếu wood).

---

## 4. UI cho Resource

Khi click vào một Resource, hiển thị các thông số cơ bản:

| Thông số | Bắt buộc |
|---|---|
| HP (hiện tại / tối đa) | Có |
| Lượng tài nguyên tối đa | Có |
| Lượng tài nguyên còn lại | Có |

---

## 5. Tiêu chí hoàn thành

- [ ] Có hàm tạo UI hiển thị đủ thông số của Unit (HP hiện tại/tối đa, damage, speed, attack range, attack delay).
- [ ] Có hàm tạo UI hiển thị thông số của Building (tối thiểu HP).
- [ ] Building sinh unit có thêm tab chọn unit.
- [ ] Tab chọn unit hiển thị thông số cơ bản + capacity + chi phí meat/gold/wood.
- [ ] Có thông báo nêu rõ lý do khi không thể sinh unit.
- [ ] Có hàm tạo UI hiển thị thông số của Resource (HP, tài nguyên tối đa, tài nguyên còn lại).
- [ ] Tất cả UI được tạo qua hàm, **không** sửa `Entity`/`Unit`/`Building` và không sửa `onClick`.
- [ ] Mỗi hàm nhận đủ tham số cho các thông số mà nó hiển thị.
- [ ] Test được bằng dữ liệu ngẫu nhiên, không phụ thuộc logic click thật.
