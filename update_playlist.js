const fs = require('fs');
const https = require('https');
const http = require('http');
const path = require('path');
const axios = require('axios');

async function downloadFile(url) {
  try {
    console.log(`Скачиваем плейлист: ${url}`);

    const parsedUrl = new URL(url);
    const isHttps = parsedUrl.protocol === 'https:';

    const config = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      timeout: 30000,
      maxRedirects: 10,
      validateStatus: null,
    };

    // Только для HTTPS применяем костыль с игнорированием ошибок сертификата
    if (isHttps) {
      config.httpsAgent = new https.Agent({
        rejectUnauthorized: false  // обходим SSL-ошибки
      });
      console.log('   Используем HTTPS с отключённой проверкой сертификата');
    } else {
      console.log('   Используем HTTP (без SSL)');
    }

    const response = await axios.get(url, config);

    if (response.status !== 200) {
      throw new Error(`Ошибка загрузки: HTTP ${response.status}`);
    }

    // Проверяем, что это действительно M3U-плейлист
    if (typeof response.data !== 'string' || !response.data.trim().startsWith('#EXTM3U')) {
      throw new Error('Получен невалидный плейлист (возможно, HTML-страница или ошибка сервера)');
    }

    return response.data;
  } catch (err) {
    console.error('Детали ошибки при скачивании:', err.code || err.message);
    throw err;
  }
}

async function processPlaylist(dropboxUrl, excludedCategories, outputFile) {
  // Нормализуем категории в массив нижнего регистра
  let excludedLower = [];
  if (typeof excludedCategories === 'string' && excludedCategories.trim() !== '') {
    excludedLower = [excludedCategories.toLowerCase().trim()];
  } else if (Array.isArray(excludedCategories)) {
    excludedLower = excludedCategories
      .filter(c => typeof c === 'string' && c.trim() !== '')
      .map(c => c.toLowerCase().trim());
  }

  try {
    console.log(`Скачиваем плейлист: ${dropboxUrl}`);
    const playlistText = await downloadFile(dropboxUrl);

    const lines = playlistText.split('\n');
    const newLines = [];
    let removedCount = 0;
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // Сохраняем заголовок #EXTM3U
      if (i === 0 && line.trim().startsWith('#EXTM3U')) {
        newLines.push(line);
        i++;
        continue;
      }

      // Если это строка #EXTINF
      if (line.trim().startsWith('#EXTINF:')) {
        let shouldSkip = false;

        if (excludedLower.length > 0) {
          // Ищем group-title="..." или group-title='...'
          const groupMatch = line.match(/group-title=["']([^"']+)["']/i);
          if (groupMatch) {
            const group = groupMatch[1].toLowerCase().trim();
            if (excludedLower.includes(group)) {
              shouldSkip = true;
            }
          }
        }

        if (shouldSkip) {
          // Пропускаем #EXTINF и следующую строку (URL канала)
          i += 2;
          removedCount++;
          continue;
        }
      }

      // Сохраняем все остальные строки
      newLines.push(line);
      i++;
    }

    const updatedPlaylist = newLines.join('\n');

    // Убираем возможные лишние пустые строки в конце
    const finalPlaylist = updatedPlaylist.trim() + '\n';

    const fullPath = path.resolve(process.cwd(), outputFile);
    fs.writeFileSync(fullPath, finalPlaylist);

    console.log(`Обновлённый плейлист сохранён в ${outputFile}`);
    console.log(`   Удалено каналов: ${removedCount} (категории: ${excludedLower.join(', ') || 'нет'})`);
  } catch (err) {
    console.error(`Ошибка при обработке ${dropboxUrl}:`, err);
  }
}

async function main() {
  // === ЗДЕСЬ ДОБАВЛЯЙТЕ СВОИ ПЛЕЙЛИСТЫ ===
  // Пример вызова:
  // await processPlaylist(
  //   'https://www.dropbox.com/s/sfcqivm9jtq279g/RO$TIK_TV.m3u?raw=1',
  //   'LOVE 🔞',                                   // одна категория (строка)
  //   'R$_TV.m3u'
  // );

  await processPlaylist(
    'https://tva.in.ua/iptv/s/avto.m3u?raw=1',
    '♥18+',                                   // одна категория (строка)
    'auto.m3u'
  );

  await processPlaylist(
    'http://link-pile.ch/iptv/p/475uf8Fpmn3C27/Sharavoz.Tv.ott.m3u?p=1',
    'XXX Adult',                                   // одна категория (строка)
    'Sharovoz-TV.m3u'
  );

  await processPlaylist(
    'http://link-pile.ch/iptv/p/8ZRAvU7tYWu9ic/Sharavoz.Tv.ott.m3u?p=1',
    'XXX Adult',                                   // одна категория (строка)
    'Sharovoz-TV-2.m3u'
  );

  await processPlaylist(
    'http://b8f0a4430b68.goodstreem.org/playlists/uplist/f82d4e23cdf8f99745ceeca29a791310/playlist.m3u8?p=1',
    '',                                   // одна категория (строка)
    'GODSTREAM.m3u'
  );

  await processPlaylist(
    'http://372e59761150.yourlistbest.net/playlists/uplist/883c53502e27ba4003ee1c06fbd00024/playlist.m3u8?p=1',
    '',                                   // одна категория (строка)
    'YBT.m3u'
  );

  await processPlaylist(
    'http://26d7a5136393.zatikov.net/playlists/uplist/afeeea5a979e447329498bc9fc88716e/playlist.m3u8?raw=1',
    'взрослые',                                   // одна категория (строка)
    'm3url-tv.m3u'
  );

  await processPlaylist(
    'http://u.vipl.one/high/9i7mez8jhs/playlist.m3u8?raw=1',
    'Федеральные',                             // одна категория (строка)
    'VIPL_ONE.m3u'
  );

  await processPlaylist(
    'http://lis.tvdosug.net/api/2018c4c4ccb968cd24db316fdc6d7c7da7e/high/ottnav.m3u8',
    'XXX',                             // одна категория (строка)
    'TV-DOSUG.m3u'
  );

  await processPlaylist(
    'https://dl.dropbox.com/s/u9a0m18jmdr44tb/playlist_free.m3u8?raw=1',
    ' ',                             // одна категория (строка)
    'UA-Free.m3u'
  );


  await processPlaylist(
    'http://u.vipl.one/high/3h98wcmuyi/playlist.m3u8?raw=1',
    'Федеральные',                             // одна категория (строка)
    'VIPL-TWO.m3u'
  );

  await processPlaylist(
    'http://u.vipl.one/high/734xh9cn6p/playlist.m3u8?raw=1',
    'Федеральные',                             // одна категория (строка)
    'VIPL-THREE.m3u'
  );

  await processPlaylist(
    'http://u.vipl.one/high/vjizp2e6mb/playlist.m3u8?raw=1',
    'Федеральные',                             // одна категория (строка)
    'VIPL-FOUR.m3u'
  );

  await processPlaylist(
    'http://u.vipl.one/high/9uyzpadbe8/playlist.m3u8?raw=1',
    'Федеральные',                             // одна категория (строка)
    'VIPL-FIVE.m3u'
  );

  await processPlaylist(
    'http://u.vipl.one/high/w246nh8c9b/playlist.m3u8?raw=1',
    'Федеральные',                             // одна категория (строка)
    'VIPL6.m3u'
  );

  await processPlaylist(
    'http://u.vipl.one/high/miwu7vnyk2/playlist.m3u8?raw=1',
    'Федеральные',                             // одна категория (строка)
    'VIPL7.m3u'
  );

  await processPlaylist(
    'http://u.vipl.one/high/y8hrwpnf45/playlist.m3u8?raw=1',
    'Федеральные',                             // одна категория (строка)
    'VIPL8.m3u'
  );

  await processPlaylist(
    'http://u.vipl.one/high/ie36dbjx9k/playlist.m3u8?raw=1',
    'Федеральные',                             // одна категория (строка)
    'VIPL9.m3u'
  );

  await processPlaylist(
    'http://u.vipl.one/high/wn49ab7yv5/playlist.m3u8?raw=1',
    'Федеральные',                             // одна категория (строка)
    'VIPL10.m3u'
  );

  await processPlaylist(
    'http://u.vipl.one/high/r2zas3peth/playlist.m3u8?raw=1',
    'Федеральные',                             // одна категория (строка)
    'VIPL11.m3u'
  );

  await processPlaylist(
    'http://u.vipl.one/high/97vp2hnijazc/playlist.m3u8?raw=1',
    'Федеральные',                             // одна категория (строка)
    'VIPL12.m3u'
  );

  await processPlaylist(
    'http://u.vipl.one/high/putkbxz38h/playlist.m3u8?raw=1',
    'Федеральные',                             // одна категория (строка)
    'VIPL13.m3u'
  );

  await processPlaylist(
    'http://u.vipl.one/high/wih4sryefm/playlist.m3u8?raw=1',
    'Федеральные',                             // одна категория (строка)
    'VIPL14.m3u'
  );
  
  // Добавьте столько вызовов, сколько нужно
  // =========================================

  console.log('Все плейлисты обработаны');
}

main().catch(err => {
  console.error('Критическая ошибка:', err);
  process.exit(1);
});
