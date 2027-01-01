-- Expand existing JPEG byte limit atomically without changing existing messages.
ALTER TABLE sc_support_messages
 DROP CONSTRAINT IF EXISTS sc_support_messages_image_check,
 ADD CONSTRAINT sc_support_messages_image_check CHECK (octet_length(image) BETWEEN 4 AND 2097152);
