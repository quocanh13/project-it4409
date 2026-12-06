# Đề xuất đồng bộ game nhiều người chơi

## Quyết định đề xuất

Dùng **server có quyền quyết định trạng thái trận đấu**. Client Phaser chỉ gửi lệnh của người chơi (`move`, `attack`, `train`, `build`, `cancel`) và hiển thị trạng thái server trả về. Kết nối bằng WebSocket qua `wss://` trong môi trường triển khai. Mỗi trận là một room với một vòng cập nhật cố định; server xử lý lệnh theo thứ tự, tính mô phỏng, rồi gửi thay đổi cho các client trong room.

Không chọn mô hình mỗi client tự chạy toàn bộ game rồi trao đổi vị trí: `GameScene`, `GameState`, Phaser Arcade Physics, đường đi và sinh quân hiện đều thay đổi trạng thái ngay trên client. Hai máy có thể cho kết quả khác nhau vì thời gian frame, thứ tự xử lý va chạm và số ngẫu nhiên. Server phải là nguồn dữ liệu thống nhất cho HP, vị trí, tài nguyên và kết quả giao tranh.

## Trạng thái và quyền sở hữu

| Dữ liệu | Server quản lý | Client hiển thị / gửi lệnh |
| --- | --- | --- |
| Trận, người chơi, faction, map, seed | Tạo và xác thực | Vào room, tải map |
| Unit/building/resource | ID duy nhất, loại, faction, vị trí, HP, trạng thái, mục tiêu | Tạo sprite theo snapshot, nội suy vị trí |
| Kinh tế và capacity | Số dư, giới hạn, giá, thu thập, đặt chỗ | Hiển thị HUD, gửi yêu cầu train/build |
| Di chuyển và giao tranh | Pathfinding, va chạm, cooldown, damage, chết | Gửi move/attack, chạy hiệu ứng nhìn thấy |
| Chọn entity, camera, tab UI | Không cần đồng bộ | Quản lý cục bộ |

`GameState.canSpawn`, `reserveUnit`, `returnCapacity` và `Building.spawnUnit` cần chuyển quyền quyết định sang server. Client không được gửi số dư mới, HP mới hoặc tọa độ cuối cùng; những giá trị đó phải do server tính. Lệnh train/build cần kiểm tra lại faction sở hữu, tài nguyên, capacity, vị trí hợp lệ và trạng thái công trình tại thời điểm server xử lý.

## Giao thức tối thiểu

- `join`: phiên đăng nhập, `roomId`, phiên bản giao thức; server trả `playerId`, `factionId`, map/seed, tick hiện tại và **full snapshot**.
- `command`: `{commandId, clientSeq, targetTick?, type, payload}`. Các loại ban đầu: chọn nhóm unit để move, attack target, train unit. `build` bổ sung khi logic xây dựng có thật. Server trả `accepted/rejected` kèm lý do.
- `state`: `{serverTick, lastProcessedSeq, entitiesChanged, entitiesRemoved, resources, capacities, events}`. Gửi delta cho các tick thường; gửi full snapshot định kỳ hoặc khi client vào lại.
- `event`: sự kiện một lần như unit sinh ra, hit, chết, hoàn tất huấn luyện. Có ID để client không phát hiệu ứng hai lần khi nhận lại dữ liệu.

Mọi entity cần ID ổn định độc lập với tham chiếu object Phaser. Mỗi message có `serverTick` tăng dần. Client bỏ qua snapshot cũ, phát hiện thiếu chuỗi và xin full snapshot. `commandId` giúp server xử lý lệnh lặp sau reconnect đúng một lần.

## Nhịp đồng bộ và hiển thị

Khởi đầu bằng tick mô phỏng cố định **20 lần/giây**, phát delta **10–20 lần/giây**; đo số entity và băng thông thật trước khi điều chỉnh. Chỉ gửi entity đổi trạng thái, lượng hóa tọa độ/HP phù hợp và ưu tiên các entity gần vùng camera khi bản đồ lớn. Client giữ một bộ đệm ngắn để nội suy vị trí unit khác. Lệnh di chuyển của chính người chơi có thể hiển thị phản hồi tức thì, rồi sửa theo snapshot server; việc dự đoán đầy đủ pathfinding/giao tranh nên để sau vì dễ lệch với Phaser Physics.

Server xác nhận ngay lệnh train/build hoặc trả lý do thiếu tài nguyên, thiếu capacity, sai faction, công trình không tồn tại. HUD và tab huấn luyện lấy số liệu từ snapshot/ack, không tự trừ số dư trước khi xác nhận.

## Vòng đời kết nối và an toàn

1. Tạo room, gán faction và kiểm tra phiên người chơi; chỉ người có quyền mới điều khiển faction tương ứng.
2. Kiểm tra schema và giới hạn tốc độ lệnh. Kiểm tra `entityId`/`targetId` còn tồn tại, thuộc quyền điều khiển và mục tiêu hợp lệ.
3. Khi mất kết nối, giữ chỗ trong thời gian ngắn. Client kết nối lại bằng token phiên, nhận snapshot mới, gửi lại lệnh chưa được xác nhận với `commandId` cũ.
4. Ghi log `roomId`, tick, lệnh được chấp nhận/từ chối và hash trạng thái theo mốc để tìm lỗi lệch. Chỉ lưu thông tin cần thiết, không log token.
5. Kết thúc trận khi điều kiện thắng được server xác nhận; server phát kết quả cuối và đóng room sau thời gian chờ.

## Thứ tự triển khai

1. Tách mô hình trạng thái và các quy tắc game khỏi `GameScene`/sprite Phaser thành module TypeScript dùng chung hoặc module server. Định nghĩa ID, command và snapshot trước.
2. Dựng server room + WebSocket + full snapshot; cho hai client xem cùng một map và unit, chưa cần điều khiển.
3. Chuyển move/attack sang command; server chạy tick cố định và phát delta. Kiểm tra hai client thấy cùng vị trí/HP.
4. Chuyển tài nguyên, capacity và train/build sang server; UI chỉ đọc snapshot và ack.
5. Bổ sung reconnect, snapshot định kỳ, đo băng thông, stress test và kiểm tra gian lận.

## Tiêu chí kiểm chứng

- Hai client vào cùng room nhận cùng map, faction và danh sách entity; client vào muộn cũng nhận đúng trạng thái.
- Lệnh của faction A không thể điều khiển entity faction B; lệnh thiếu tài nguyên/capacity bị từ chối và mọi client vẫn có cùng số dư.
- Với mô phỏng chạy 10 phút, HP, vị trí, unit count và tài nguyên ở hai client khớp snapshot server sau khi hết độ trễ hiển thị.
- Mất mạng rồi kết nối lại không tạo unit hoặc trừ tài nguyên hai lần.
- Đo và ghi p95 độ trễ từ lệnh đến ack, băng thông mỗi client, kích thước snapshot và thời gian tick ở số entity mục tiêu.

## Nguồn tham khảo

- [MDN: WebSocket API](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API) — kết nối hai chiều giữa browser và server.
- [MDN: Writing WebSocket client applications](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API/Writing_WebSocket_client_applications) — dùng `wss://` khi triển khai qua HTTPS.
- [Unity: Competitive games](https://docs.unity.com/en-us/multiplayer/game-types/competitive-games) — mô hình server có quyền quyết định cho game cạnh tranh.
- [Colyseus: Netcode](https://docs.colyseus.io/netcode) — nội suy và hòa giải trạng thái client với server.
