INSERT OR IGNORE INTO categories (id, name, icon, createdAt) VALUES
  ('local-category-design', 'Design & CAD', 'FaDraftingCompass', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('local-category-language', 'Languages', 'FaLanguage', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('local-category-digital', 'Digital Skills', 'FaLaptop', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));

INSERT OR IGNORE INTO courses (id, title, description, price, author, parts, cover, deletedAt, createdAt, updatedAt, categoryId, instructorId, durationHours, level, isFeatured, published, contentComingSoon) VALUES
  ('local-course-autocad', 'AutoCAD for Beginners', 'Learn the essential drafting tools and create your first technical drawing.', 89000, 'teacher@khub.test', 6, '/assets/AutoCAD%20Logo-Beu_w22g.png', NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'local-category-design', 'local-teacher-profile', 10, 'beginner', 1, 1, 0),
  ('local-course-english', 'Conversational English', 'Build confidence with practical listening and everyday speaking lessons.', 49000, 'teacher@khub.test', 4, '/assets/confident-teacher-explaining-lesson-pupils%201-DsB1U4nv.png', NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'local-category-language', 'local-teacher-profile', 8, 'beginner', 0, 1, 0),
  ('local-course-digital', 'Digital Skills Essentials', 'A friendly introduction to useful digital tools and online safety.', 0, 'teacher@khub.test', 3, '/assets/Rectangle%2033-B4wsBTWo.png', NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'local-category-digital', 'local-teacher-profile', 4, 'beginner', 0, 1, 0),
  ('local-course-draft', 'Draft Course Preview', 'A private draft course used to test publishing permissions.', 25000, 'teacher@khub.test', 1, '', NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'local-category-design', 'local-teacher-profile', 0, 'beginner', 0, 0, 0);

INSERT OR IGNORE INTO lessons (id, courseId, title, description, isFree, videoUrl, pdfKey, pdfUrl, pdfSize, orderIndex, deletedAt, createdAt, updatedAt) VALUES
  ('local-lesson-autocad-1', 'local-course-autocad', 'Getting Started with AutoCAD', 'Set up the workspace and explore the drawing area.', 1, NULL, NULL, NULL, 0, 1, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('local-lesson-autocad-2', 'local-course-autocad', 'Drawing Basic Shapes', 'Practice lines, circles, and precise measurements.', 0, NULL, NULL, NULL, 0, 2, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('local-lesson-autocad-3', 'local-course-autocad', 'Editing and Modifying Objects', 'Use core editing commands to refine a drawing.', 0, NULL, NULL, NULL, 0, 3, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('local-lesson-autocad-4', 'local-course-autocad', 'Layers and Organization', 'Organize drawing elements with layers.', 0, NULL, NULL, NULL, 0, 4, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('local-lesson-autocad-5', 'local-course-autocad', 'Dimensions and Annotations', 'Add dimensions and clear notes to technical drawings.', 0, NULL, NULL, NULL, 0, 5, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('local-lesson-autocad-6', 'local-course-autocad', 'Preparing Your First Drawing', 'Review and prepare a drawing for sharing.', 0, NULL, NULL, NULL, 0, 6, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('local-lesson-english-1', 'local-course-english', 'Introductions and Greetings', 'Use common phrases to introduce yourself.', 1, NULL, NULL, NULL, 0, 1, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('local-lesson-english-2', 'local-course-english', 'Everyday Conversations', 'Practice useful phrases for daily situations.', 0, NULL, NULL, NULL, 0, 2, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('local-lesson-english-3', 'local-course-english', 'Listening for Key Information', 'Practice listening for names, times, and important details.', 0, NULL, NULL, NULL, 0, 3, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('local-lesson-english-4', 'local-course-english', 'Speaking with Confidence', 'Build longer answers using familiar vocabulary.', 0, NULL, NULL, NULL, 0, 4, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('local-lesson-digital-1', 'local-course-digital', 'Staying Safe Online', 'Recognize common risks and protect your accounts.', 1, NULL, NULL, NULL, 0, 1, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('local-lesson-digital-2', 'local-course-digital', 'Managing Files and Folders', 'Keep documents organized and easy to find.', 0, NULL, NULL, NULL, 0, 2, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('local-lesson-digital-3', 'local-course-digital', 'Using Online Services', 'Use common online tools thoughtfully and securely.', 0, NULL, NULL, NULL, 0, 3, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));

INSERT OR IGNORE INTO teachers (id, name, email, permitted, deletedAt, createdAt, updatedAt) VALUES
  ('local-teacher-profile', 'Local Test Teacher', 'teacher@khub.test', 1, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));

INSERT OR IGNORE INTO subscriptions (id, courseId, userEmail, paymentPlan, payments, active, createdAt, updatedAt) VALUES
  ('local-subscription-active', 'local-course-autocad', 'student@khub.test', 'full', '[{"amount":"full","paid":true}]', 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('local-subscription-half', 'local-course-english', 'student@khub.test', 'half', '[{"amount":"half","paid":true},{"amount":"half","paid":false}]', 0, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));

INSERT OR IGNORE INTO lesson_progress (id, userId, courseId, lessonId, completedAt) VALUES
  ('local-progress-autocad-1', 'local-student-khub', 'local-course-autocad', 'local-lesson-autocad-1', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));

INSERT OR IGNORE INTO reviews (id, courseId, userId, userEmail, username, rating, comment, deletedAt, createdAt, updatedAt) VALUES
  ('local-review-autocad', 'local-course-autocad', 'local-student-khub', 'student@khub.test', 'Local Student', 5, 'Clear explanations and a helpful pace.', NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('local-review-english', 'local-course-english', 'local-student-khub', 'student@khub.test', 'Local Student', 4, 'Useful lessons for everyday conversation.', NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));

INSERT OR IGNORE INTO bundles (id, title, courseIds, discountPercent, createdAt, updatedAt) VALUES
  ('local-bundle-foundations', 'Learning Foundations', '["local-course-autocad","local-course-english"]', 10, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));

INSERT OR IGNORE INTO settings (key, value, updatedAt) VALUES
  ('faqs', '[{"id":"local-faq-start","question":"How do I get started?","answer":"Create a student account, choose a course, and follow its lessons."},{"id":"local-faq-access","question":"Can I study at my own pace?","answer":"Yes. Your enrolled courses are available from your learning dashboard."}]', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('membership_plans', '[{"id":"local-monthly","name":"Monthly","price":15000,"duration":"1 month"},{"id":"local-yearly","name":"Yearly","price":150000,"duration":"12 months"}]', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));

INSERT OR IGNORE INTO news (id, title, body, authorName, visible, deletedAt, createdAt, updatedAt) VALUES
  ('local-news-welcome', 'Welcome to the K-Hub local demo', 'This synthetic announcement is available for testing the news feed.', 'K-Hub Team', 1, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));

INSERT OR IGNORE INTO blog (id, title, excerpt, content, authorName, tags, cover, createdAt, updatedAt) VALUES
  ('local-blog-study-habits', 'Building a steady study habit', 'Small, regular study sessions can make learning more manageable.', 'Choose a realistic time, set one clear goal, and review what you learned. This local article is sample content for testing the blog pages.', 'K-Hub Team', '["learning","study-tips"]', '/assets/Rectangle%2021-DsLz5l0O.png', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));

INSERT OR IGNORE INTO notifications (id, type, fromEmail, toEmail, toRole, message, handled, createdAt, updatedAt) VALUES
  ('local-notification-support', 'support', 'student@khub.test', NULL, 'admin', 'Local test support request: please review the learning dashboard.', 0, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
