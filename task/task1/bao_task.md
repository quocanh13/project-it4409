# Bảo
> **Asset:** Có thể sử dụng asset ở 2 folder sau tùy theo từng phần cho hợp lý
- public\assets\ui elements
- public\assets\ui
- Các icon của các thực thể khác có thể tìm trong các folder trong asset để lấy tùy vào loại thực thể.

## Unit
- Khi click vào Unit thì hiển thị các thông số như: HP (hp tối đa và hiện tại), damage, speed, attack range, attack delay
- Có thể làm thêm hiển thị cả tên, icon, ... cho đẹp

## Building
- Khi click vào Building thì hiển thị các thông số của building: HP, ...
- Nếu building có thể Unit như Archery, Barrack, .... thì có thêm 1 tab để chọn unit sinh ra.
- Ở tab chọn unit sinh ra thì mỗi unit có các thông số cơ bản như ở phần Unit ở trên và thêm capacity, tài nguyên cần để sinh unit (meat, gold, wood).
- Nếu không thể sinh unit (Thiếu capacity, gold, meat, wood) thì tạo một thông báo để player biết là lý do không thể sinh unit là gì.

## Resource
- Khi click vào cũng hiển thị các thông số cơ bản như HP,lượng tài nguyên tối đa và còn lại.

>**Lưu ý:**
- Toàn bộ đều triển khai thành dạng các hàm để tạo UI chứ không tích hợp trực tiếp vào Entity, Unit, Building, ... hay điều chỉnh sự kiện onClick.
- UI cần những thông số gì thì hàm nhận đủ các tham số như vậy.
- Việc tích hợp vào logic khi click sẽ được thực hiện sau. Cứ test với các tham số ngẫu nhiên là được