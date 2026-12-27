-- 所有演示账号密码均为 123456，库中保存 BCrypt 摘要
INSERT INTO app_user (id, username, password_hash, nickname, phone, role, status, last_login_at, created_at, updated_at) VALUES
(1, 'admin', '$2a$10$Ov/d.jFkIqSwkYaAbk65OuYq45PTji04BfTrT1ve8UB2JsMAyryp6', '甜序主理人', '13800000001', 'ADMIN', 1, DATEADD('DAY', -1, CURRENT_TIMESTAMP), DATEADD('DAY', -60, CURRENT_TIMESTAMP), CURRENT_TIMESTAMP),
(2, 'customer', '$2a$10$Ov/d.jFkIqSwkYaAbk65OuYq45PTji04BfTrT1ve8UB2JsMAyryp6', '林小满', '13800001234', 'USER', 1, DATEADD('DAY', -2, CURRENT_TIMESTAMP), DATEADD('DAY', -38, CURRENT_TIMESTAMP), CURRENT_TIMESTAMP),
(3, 'summer', '$2a$10$Ov/d.jFkIqSwkYaAbk65OuYq45PTji04BfTrT1ve8UB2JsMAyryp6', '苏禾', '13900005678', 'USER', 1, DATEADD('DAY', -3, CURRENT_TIMESTAMP), DATEADD('DAY', -26, CURRENT_TIMESTAMP), CURRENT_TIMESTAMP);

ALTER TABLE app_user ALTER COLUMN id RESTART WITH 100;

INSERT INTO address (id, user_id, contact_name, phone, region, detail, tag, is_default, created_at, updated_at) VALUES
(1, 2, '林小满', '13800001234', '浙江省杭州市西湖区', '云栖路 26 号 栖云公寓 2 幢 502', '家', 1, DATEADD('DAY', -30, CURRENT_TIMESTAMP), CURRENT_TIMESTAMP),
(2, 2, '林小满', '13800001234', '浙江省杭州市西湖区', '文三路 90 号 创意园 A 座 3F', '公司', 0, DATEADD('DAY', -20, CURRENT_TIMESTAMP), CURRENT_TIMESTAMP),
(3, 3, '苏禾', '13900005678', '浙江省杭州市拱墅区', '小河直街 12 号 3 单元 201', '家', 1, DATEADD('DAY', -15, CURRENT_TIMESTAMP), CURRENT_TIMESTAMP);
ALTER TABLE address ALTER COLUMN id RESTART WITH 100;

INSERT INTO favorite (user_id, product_id, created_at) VALUES
(2, 102, DATEADD('DAY', -9, CURRENT_TIMESTAMP)),
(2, 301, DATEADD('DAY', -7, CURRENT_TIMESTAMP)),
(2, 403, DATEADD('DAY', -3, CURRENT_TIMESTAMP)),
(3, 101, DATEADD('DAY', -4, CURRENT_TIMESTAMP));
