// Batch 3: extra reference tables. Merged into REFS by refs.js.
const md = [
  ['# Heading 1', 'Largest heading (## for 2, ### for 3…)'], ['**bold**', 'Bold text'], ['*italic*', 'Italic text'], ['***both***', 'Bold and italic'], ['~~strike~~', 'Strikethrough'],
  ['`code`', 'Inline code'], ['```', 'Fenced code block (add a language after the opening fence)'], ['[text](https://url)', 'Link'], ['![alt](image.png)', 'Image'], ['> quote', 'Block quote'],
  ['- item', 'Bulleted list (or * item)'], ['1. item', 'Numbered list'], ['- [ ] task', 'Task list item (use [x] when done)'], ['---', 'Horizontal rule'], ['| a | b |', 'Table row; add |---|---| under the header row'],
  ['[^1]', 'Footnote reference (define it with [^1]: text)'], ['<https://url>', 'Automatic link'], ['\\*', 'Escape a special character'],
]
const docker = [
  ['docker ps', 'List running containers'], ['docker ps -a', 'List all containers, including stopped'], ['docker images', 'List local images'], ['docker pull nginx', 'Download an image'],
  ['docker build -t myapp .', 'Build an image from the Dockerfile in this folder'], ['docker run -d -p 8080:80 --name web nginx', 'Start a container in the background, mapping a port'],
  ['docker run --rm -it ubuntu bash', 'Run a throwaway interactive container'], ['docker exec -it web sh', 'Open a shell inside a running container'], ['docker logs -f web', 'Follow a container’s logs'],
  ['docker stop web', 'Stop a container'], ['docker start web', 'Start a stopped container'], ['docker restart web', 'Restart a container'], ['docker rm web', 'Remove a stopped container'],
  ['docker rmi myapp', 'Remove an image'], ['docker cp web:/app/file.txt .', 'Copy a file out of a container'], ['docker inspect web', 'Show full details as JSON'], ['docker stats', 'Live CPU and memory use'],
  ['docker volume ls', 'List volumes'], ['docker network ls', 'List networks'], ['docker system prune', 'Remove stopped containers and unused data (asks first)'],
  ['docker compose up -d', 'Start everything in docker-compose.yml in the background'], ['docker compose down', 'Stop and remove the compose containers'], ['docker compose logs -f', 'Follow logs of all services'], ['docker compose build', 'Rebuild the compose images'],
]
const ports = [
  [20, 'FTP data', 'File transfer'], [21, 'FTP', 'File transfer control'], [22, 'SSH / SFTP', 'Secure shell and secure file transfer'], [23, 'Telnet', 'Unencrypted remote login'], [25, 'SMTP', 'Server-to-server email'],
  [53, 'DNS', 'Domain name lookups'], [67, 'DHCP server', 'Hands out IP addresses'], [68, 'DHCP client', 'Receives IP addresses'], [80, 'HTTP', 'Web pages'], [110, 'POP3', 'Email download'], [123, 'NTP', 'Time sync'],
  [143, 'IMAP', 'Email access'], [161, 'SNMP', 'Network monitoring'], [389, 'LDAP', 'Directory services'], [443, 'HTTPS', 'Secure web pages'], [445, 'SMB', 'Windows file sharing'], [465, 'SMTPS', 'Email submission over TLS'],
  [587, 'SMTP submission', 'Email sending from apps and clients'], [993, 'IMAPS', 'Email access over TLS'], [995, 'POP3S', 'Email download over TLS'], [1433, 'Microsoft SQL Server', 'Database'], [1521, 'Oracle Database', 'Database'],
  [1883, 'MQTT', 'IoT messaging'], [2049, 'NFS', 'Network file system'], [3000, 'Dev server', 'Common default for Node, React and Grafana'], [3306, 'MySQL / MariaDB', 'Database'], [3389, 'RDP', 'Windows remote desktop'],
  [5173, 'Vite', 'Default dev server'], [5432, 'PostgreSQL', 'Database'], [5672, 'RabbitMQ', 'Message broker (AMQP)'], [5900, 'VNC', 'Remote desktop'], [6379, 'Redis', 'In-memory store'],
  [8080, 'HTTP alternate', 'Proxies and dev servers'], [8443, 'HTTPS alternate', 'Secure alternate web port'], [8883, 'MQTT over TLS', 'Secure IoT messaging'], [9200, 'Elasticsearch', 'Search HTTP API'],
  [11211, 'Memcached', 'Cache'], [27017, 'MongoDB', 'Database'],
]
const sym = []
const add = (g, items) => items.forEach(([c, n]) => sym.push([c, n, g]))
add('Arrows', [['←', 'Left arrow'], ['→', 'Right arrow'], ['↑', 'Up arrow'], ['↓', 'Down arrow'], ['↔', 'Left-right arrow'], ['↕', 'Up-down arrow'], ['⇐', 'Left double arrow'], ['⇒', 'Right double arrow'], ['⇔', 'Left-right double arrow'], ['↩', 'Return arrow'], ['↻', 'Clockwise arrow']])
add('Math', [['±', 'Plus-minus'], ['×', 'Multiplication'], ['÷', 'Division'], ['≠', 'Not equal'], ['≈', 'Approximately'], ['≤', 'Less or equal'], ['≥', 'Greater or equal'], ['∞', 'Infinity'], ['√', 'Square root'], ['∑', 'Sum'], ['π', 'Pi'], ['°', 'Degree'], ['µ', 'Micro'], ['²', 'Squared'], ['³', 'Cubed'], ['½', 'One half'], ['¼', 'One quarter'], ['¾', 'Three quarters'], ['‰', 'Per mille']])
add('Currency', [['€', 'Euro'], ['£', 'Pound'], ['¥', 'Yen or yuan'], ['₹', 'Indian rupee'], ['¢', 'Cent'], ['₿', 'Bitcoin'], ['₩', 'Won'], ['₽', 'Ruble'], ['₺', 'Lira']])
add('Punctuation', [['©', 'Copyright'], ['®', 'Registered'], ['™', 'Trademark'], ['§', 'Section'], ['¶', 'Paragraph'], ['†', 'Dagger'], ['•', 'Bullet'], ['…', 'Ellipsis'], ['–', 'En dash'], ['—', 'Em dash'], ['‘', 'Left single quote'], ['’', 'Right single quote'], ['“', 'Left double quote'], ['”', 'Right double quote'], ['«', 'Left guillemet'], ['»', 'Right guillemet'], ['¡', 'Inverted exclamation'], ['¿', 'Inverted question']])
add('Symbols', [['✓', 'Check mark'], ['✔', 'Heavy check mark'], ['✗', 'Ballot x'], ['✘', 'Heavy ballot x'], ['★', 'Black star'], ['☆', 'White star'], ['♥', 'Heart'], ['♦', 'Diamond'], ['♣', 'Club'], ['♠', 'Spade'], ['☀', 'Sun'], ['☁', 'Cloud'], ['☂', 'Umbrella'], ['☎', 'Telephone'], ['✉', 'Envelope'], ['✂', 'Scissors'], ['♪', 'Music note'], ['♫', 'Beamed notes'], ['⚠', 'Warning'], ['✿', 'Flower'], ['☺', 'Smile'], ['⌘', 'Command key'], ['⌥', 'Option key'], ['⇧', 'Shift key']])
add('Box drawing', [['─', 'Horizontal line'], ['│', 'Vertical line'], ['┌', 'Top left corner'], ['┐', 'Top right corner'], ['└', 'Bottom left corner'], ['┘', 'Bottom right corner'], ['├', 'Left tee'], ['┤', 'Right tee'], ['┬', 'Top tee'], ['┴', 'Bottom tee'], ['┼', 'Cross'], ['█', 'Full block'], ['░', 'Light shade'], ['▒', 'Medium shade']])

export const refs3 = {
  'markdown-cheatsheet': { cols: ['Syntax', 'What it does'], rows: md, mono: [0], copy: 0 },
  'docker-cheatsheet': { cols: ['Command', 'What it does'], rows: docker, mono: [0], copy: 0 },
  'port-numbers': { cols: ['Port', 'Service', 'Used for'], rows: ports, mono: [0] },
  'special-characters': { cols: ['Symbol', 'Name', 'Group'], rows: sym, copy: 0 },
}
