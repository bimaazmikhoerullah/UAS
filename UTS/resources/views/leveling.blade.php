<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>Leveling Progress</title>
    <style>
        body { font-family: ui-sans-serif, system-ui, sans-serif; margin: 2rem auto; max-width: 52rem; padding: 0 1rem; }
        textarea { width: 100%; min-height: 24rem; font-family: ui-monospace, monospace; padding: .75rem; box-sizing: border-box; }
        button { margin-top: .75rem; padding: .5rem 1rem; cursor: pointer; }
        .status { margin-top: .75rem; }
    </style>
</head>
<body>
    <h1>Leveling Progress</h1>
    <p>Editor untuk data progres leveling yang disimpan di storage aplikasi.</p>

    <form id="leveling-form">
        <textarea id="progress" name="progress">{{ json_encode($progress ?? [], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) }}</textarea>
        <button type="submit">Simpan</button>
    </form>

    <div class="status" id="status" role="status"></div>

    <script>
        const form = document.getElementById('leveling-form');
        const field = document.getElementById('progress');
        const status = document.getElementById('status');

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            let progress;
            try {
                progress = JSON.parse(field.value);
            } catch (error) {
                status.textContent = 'JSON tidak valid.';
                return;
            }

            const response = await fetch('/leveling/update', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content ?? '',
                },
                body: JSON.stringify({ progress }),
            });

            status.textContent = response.ok ? 'Tersimpan.' : 'Gagal menyimpan.';
        });
    </script>
</body>
</html>
