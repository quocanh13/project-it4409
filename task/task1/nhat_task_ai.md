# Nhiệm vụ: Map, độ cao và tìm đường

> Tài liệu này mô tả phạm vi công việc cho phần **map + hệ thống tìm đường**.
> Tham khảo thêm `README.md` để nắm cấu trúc project và cách các entity hoạt động.

---

## 0. Ràng buộc chung

- **Không sửa bất kỳ file nào liên quan tới entity** (`src/game/entities/**`).
- Việc tích hợp hàm tìm đường vào `Unit` sẽ làm ở giai đoạn sau, **không thuộc nhiệm vụ này**.
- Nếu thật sự buộc phải sửa file entity, phải báo lại **lý do** và **nội dung sửa** trước khi làm.
- Chưa cần làm hiệu ứng sương mù / che khuất vùng chưa có unit phe ta đi tới.
- Decoration **chỉ để trang trí**, không có logic và không ảnh hưởng tới game.

---

## 1. Map

### 1.1. Asset sử dụng

| Mục đích                                        | Thư mục                              |
| -------------------------------------------------- | -------------------------------------- |
| Tilemap (nền, nước, bóng)                      | `public/assets/terrain/tileset/`     |
| Decoration (cây bụi, mây, đá, vịt cao su...) | `public/assets/terrain/decorations/` |

- Tilemap gồm: `tilemap_color1..5.png`, `water_background_color.png`, `shadow.png`, `water_foam.png`.
- Decoration gồm các nhóm: `bushes/`, `clouds/`, `rocks/`, `rocks in the water/`, `rubber duck/`.

### 1.2. Yêu cầu

- Tạo map dựa trên bộ tilemap ở `public/assets/terrain/tileset/`.
- Thêm decoration lấy từ `public/assets/terrain/decorations/`.
  - Decoration không phải chướng ngại vật, không tham gia tìm đường hay đặt vật thể.
- Phần **resource và building đã được triển khai sẵn** trong `src/game/entities/`, có thể dùng trực tiếp để đặt lên map.
- Có thể tham khảo cách bố cục map và gameplay qua:
  - `public/assets/examples/Map.gif`
  - `public/assets/examples/Game.gif`

---

## 2. Độ cao và tìm đường

### 2.1. Độ cao của map

- Map có nhiều **vùng độ cao khác nhau**.
- Unit **không thể đi thẳng** giữa hai vùng khác độ cao.
- Muốn lên/xuống phải đi qua các vị trí đặc biệt gọi là **bậc cầu thang** (stair).
- Có thể cần lưu lại một số thông tin như:
  - tọa độ,
  - độ cao của từng vùng,
  - vị trí các bậc cầu thang,
  - vị trí các chướng ngại vật,
  - để phục vụ thuật toán tìm đường.
- Tuy nhiên đây chỉ là gợi ý, **không bắt buộc** phải lưu giống hệt. Tùy cách thiết kế, có thể lưu theo cách khác nếu thấy hợp lý hơn.

### 2.2. Chướng ngại vật

| Đối tượng                                            | Chặn di chuyển?                          | Chặn đặt vật thể? |
| -------------------------------------------------------- | ------------------------------------------ | ---------------------- |
| Vùng địa hình khác độ cao (không có cầu thang) | Có                                        | Có                    |
| Building                                                 | Có (không đi xuyên qua)                | Có                    |
| Resource `Gold`                                        | Có                                        | Có                    |
| Resource `Tree`, `Sheep`, `Pig`                    | **Không** (đi xuyên qua được)  | Có                    |
| Unit                                                     | Không (unit được phép đè lên nhau) | Có                    |
| Decoration                                               | Không                                     | Không                 |

> Lưu ý: hai cột "chặn di chuyển" và "chặn đặt vật thể" **không giống nhau** — đặc biệt là `Tree/Sheep/Pig` và `Unit`.

### 2.3. Hàm tìm đường

**Đầu vào**

- `(x0, y0)`: tọa độ bắt đầu.
- `(x1, y1)`: tọa độ đích.

**Đầu ra**

- Một mảng các điểm, mỗi điểm gồm:
  - `x`, `y`: tọa độ,
  - `altitudeLevel` (hoặc giá trị độ cao tương ứng): độ cao tại điểm đó.
- Yêu cầu: entity có thể **di chuyển thẳng** từ điểm trước tới điểm sau mà không vướng chướng ngại vật hay vượt qua vùng khác độ cao.

**Gợi ý chữ ký (TypeScript, có thể đổi tên cho phù hợp):**

```ts
type PathPoint = {
    x: number
    y: number
    altitudeLevel: number
}

function findPath(
    x0: number,
    y0: number,
    x1: number,
    y1: number
): PathPoint[]
```

- Không bắt buộc dùng thuật toán cụ thể (A*, grid, waypoint...), miễn đáp ứng đúng input/output ở trên.

---

## 3. Các hàm hỗ trợ khác

### 3.1. Lấy độ cao tại tọa độ

```ts
function getAltitudeLevelAt(x: number, y: number): number
```

- Trả về độ cao của vùng chứa điểm `(x, y)`.

### 3.2. Kiểm tra có thể đặt vật thể không

```ts
function canPlaceObject(
    x: number,
    y: number,
    width: number,
    height: number
): boolean
```

- Tâm vật thể đặt tại `(x, y)`.
- Vùng kiểm tra là hình chữ nhật có:
  - tâm `(x, y)`,
  - kích thước đúng bằng **`width × height`** (không nhân thêm hệ số).
- **Đặt được** khi và chỉ khi vùng kiểm tra **không chứa bất kỳ chướng ngại vật nào**.
- Chướng ngại vật áp dụng: **Building, Resource, Unit**.
- Decoration **không** được coi là chướng ngại vật.

---

## 4. Tiêu chí hoàn thành

- [ ] Map được dựng từ tilemap trong `public/assets/terrain/tileset/`.
- [ ] Có decoration từ `public/assets/terrain/decorations/`, không ảnh hưởng gameplay.
- [ ] Map có đủ dữ liệu (theo cách thiết kế phù hợp) để tìm đường: độ cao, cầu thang, chướng ngại vật.
- [ ] `findPath(x0, y0, x1, y1)` trả về mảng điểm `{ x, y, altitudeLevel }` đi được liên tục.
- [ ] Đường đi không cắt qua building / `Gold`, không vượt vùng khác độ cao ngoài cầu thang.
- [ ] `Tree`, `Sheep`, `Pig`, `Unit`, decoration **không** chặn di chuyển.
- [ ] `getAltitudeLevelAt(x, y)` trả đúng độ cao.
- [ ] `canPlaceObject(x, y, w, h)` kiểm tra đúng vùng `w × h` và đúng danh sách chướng ngại vật.
- [ ] Không sửa file trong `src/game/entities/`.
