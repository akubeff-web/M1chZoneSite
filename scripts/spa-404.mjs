// GitHub Pages отдаёт 404.html на неизвестные пути. Копия index.html открывает красивые ссылки /p/<код>.
import { copyFileSync } from 'node:fs';

copyFileSync('dist/index.html', 'dist/404.html');
console.log('dist/404.html создан');
