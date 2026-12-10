# Nhật
1. Map
- Tạo map dựa trên asset ở folder public\assets\terrain\tileset.
- Thêm decoration dựa trên asset ở folder public\assets\terrain\decorations. Lưu ý decoration chỉ để trang trí không có bất cứ logic hay ảnh hưởng gì tới game.
- Phần resource và building đã được triển khai, có thể sử dụng luôn trong src\game\entities\ để thêm vào map.
- Phần cấu trúc và cách sử dụng các asset để tạo map có thể tham khảo ví dụ ở public\assets\examples\Map.gif và public\assets\examples\Game.gif

2. Tìm đường
- Map có cả phần độ cao khác nhau giữa các vùng. Không thể cứ thể đi thẳng giữa các vùng có độ cao khác nhau và phải đi qua các vị trí đặc biệt gọi là "bậc cầu thang" để đi lên/xuống các vùng.
- Map phải lưu lại tọa độ, độ cao, ... để có thể triển khai thuật toán tìm đường.
- Các chướng ngại vật bao gồm: Vùng địa hình có độ cao khác nhau, building (Không thể đi cắt qua building), resource Gold (Các resource khác Tree, Sheep, Pig thì có thể đi thẳng qua). Unit không bị coi là chướng ngại vật, các Unit có thể di chuyển đè lên nhau.
- Làm một hàm tìm đường nhận đầu vào là tọa độ ban đầu (x0, y0) và tọa độ đích là (x1, y1). Kết quả trả về là một mảng chứ tọa độ x, y và độ cao tại điểm đó, mà trong đó entity có thể di chuyển thẳng từ điểm trước tới điểm sau. 

3. Các hàm khác
- Hàm lấy độ cao tại tọa độ (x, y)
- Hàm kiểm tra xem có đặt được một building ở vị trí (x, y) không. Tâm của building tại (x, y). Chỉ có thể đặt được nếu trong hình chữ nhật có tâm x, y và chiều dài/rộng bằng 1.2 lần kích thước building không có bất kỳ chướng ngại vật nào. Chướng ngại vật gồm: Building, Resource, Unit. Decoration không coi là chướng ngại vật.

> **Lưu ý:**
- Tham khảo file README.md để có thêm thông tin về cấu trúc project
- Chưa cần làm hiệu ứng sương mù/che khuất khi không có Unit của phe ta di chuyển tới.
- Không sửa đổi bất cứ file nào liên quan tới entity.
- Việc tích hợp hàm tìm đường vào cho Unit sẽ được thực hiện sau.
- Nếu thật sự cần sửa các file liên quan tới entity thì phải báo lại lý do sửa và sửa những gì.