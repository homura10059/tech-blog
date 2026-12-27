#!/usr/bin/env bash
set -euo pipefail

ORCA_BIN="${ORCA_CLI_COMMAND:-orca}"
if [[ -z "${ORCA_CLI_COMMAND:-}" ]] && ! command -v "$ORCA_BIN" >/dev/null 2>&1 && [[ -x "/Applications/Orca.app/Contents/Resources/bin/orca" ]]; then
	ORCA_BIN="/Applications/Orca.app/Contents/Resources/bin/orca"
fi
REPO_ROOT="$(git rev-parse --show-toplevel)"
RUN_ID="${VERIFY_RUN_ID:-default}"
PROOF_DIR="${VERIFY_PROOF_DIR:-}"
DEFAULT_PORT="4329"

usage() {
	cat <<'EOF'
Usage: verify-blog.sh <command> [options]

Commands:
  launch          Start local Astro server for verification
                  [--port 4329] [--mode dev|preview] [--run-id default] [--proof-dir /tmp/...]
  doctor          Verify server health, port ownership, CMS data, and Orca browser access
                  [--run-id default]
  open            Open a dedicated Orca browser tab and start console/network capture
                  [--path /] [--run-id default]
  discover-routes Print live post, tag, and series paths from the running server
                  [--run-id default]
  audit           Navigate, resize, check DOM/console/network/links, and save proof files
                  --path <route> --name <slug> [--viewport desktop|mobile]
                  [--full-page] [--check-links] [--max-links 25] [--run-id default] [--proof-dir /tmp/...]
  capture         Save screenshot and accessibility snapshot of the current browser state
                  --name <slug> [--full-page] [--run-id default] [--proof-dir /tmp/...]
  cleanup         Close the run browser tab, stop only the launched server, keep proof files
                  [--run-id default]
EOF
}

state_dir_for() {
	printf '/tmp/tech-blog-verify-state/%s' "$1"
}

default_proof_dir_for() {
	printf '/tmp/tech-blog-verify-proof/%s' "$1"
}

resolve_proof_dir() {
	local run_id="$1"
	local explicit="$2"
	local sdir
	sdir="$(state_dir_for "$run_id")"
	if [[ -n "$explicit" ]]; then
		printf '%s' "$explicit"
	elif [[ -f "$sdir/proof_dir" ]]; then
		cat "$sdir/proof_dir"
	else
		default_proof_dir_for "$run_id"
	fi
}

require_orca() {
	if ! command -v "$ORCA_BIN" >/dev/null 2>&1; then
		echo "ERROR: Orca CLI not found at '$ORCA_BIN'." >&2
		exit 1
	fi
}

read_state_var() {
	local sdir="$1"
	local key="$2"
	local file="$sdir/$key"
	if [[ ! -f "$file" ]]; then
		echo "ERROR: Missing state file '$file'. Run 'launch' first." >&2
		exit 1
	fi
	cat "$file"
}

is_pid_alive() {
	local pid="$1"
	[[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null
}

resolve_env_file() {
	if [[ -n "${MICRO_CMS_API_KEY:-}" ]]; then
		printf 'process.env'
		return 0
	fi
	if [[ -n "${TECH_BLOG_ENV_FILE:-}" && -r "${TECH_BLOG_ENV_FILE}" ]]; then
		printf '%s' "${TECH_BLOG_ENV_FILE}"
		return 0
	fi
	if [[ -r "${REPO_ROOT}/.env.local" ]]; then
		printf '%s' "${REPO_ROOT}/.env.local"
		return 0
	fi
	local common_git_dir primary_root
	common_git_dir="$(git -C "$REPO_ROOT" rev-parse --git-common-dir)"
	if [[ "$common_git_dir" != /* ]]; then
		common_git_dir="$(cd "$REPO_ROOT/$common_git_dir" && pwd)"
	fi
	primary_root="$(dirname "$common_git_dir")"
	if [[ -r "${primary_root}/.env.local" ]]; then
		printf '%s' "${primary_root}/.env.local"
		return 0
	fi
	return 1
}

cmd_launch() {
	local port="$DEFAULT_PORT"
	local mode="dev"
	local explicit_proof_dir="$PROOF_DIR"

	while [[ $# -gt 0 ]]; do
		case "$1" in
			--port) port="$2"; shift 2 ;;
			--mode) mode="$2"; shift 2 ;;
			--run-id) RUN_ID="$2"; shift 2 ;;
			--proof-dir) explicit_proof_dir="$2"; shift 2 ;;
			*) echo "ERROR: Unknown launch option '$1'." >&2; exit 1 ;;
		esac
	done

	if [[ "$mode" != "dev" && "$mode" != "preview" ]]; then
		echo "ERROR: --mode must be 'dev' or 'preview'." >&2
		exit 1
	fi

	if [[ ! -d "${REPO_ROOT}/node_modules" ]]; then
		echo "ERROR: node_modules not found. Run 'pnpm install --frozen-lockfile' first." >&2
		exit 1
	fi

	local sdir pdir
	sdir="$(state_dir_for "$RUN_ID")"
	pdir="${explicit_proof_dir:-$(default_proof_dir_for "$RUN_ID")}"

	if [[ -f "$sdir/server.pid" ]]; then
		local existing_pid
		existing_pid="$(cat "$sdir/server.pid")"
		if is_pid_alive "$existing_pid"; then
			echo "ERROR: Run '$RUN_ID' already has a live server (PID $existing_pid). Run cleanup or choose another --run-id." >&2
			exit 1
		fi
		rm -rf "$sdir"
	fi

	if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
		echo "ERROR: Port $port is already in use by another process. Pass a free --port." >&2
		exit 1
	fi

	local env_source
	if ! env_source="$(resolve_env_file)"; then
		echo "ERROR: MICRO_CMS_API_KEY is missing. Set MICRO_CMS_API_KEY, set TECH_BLOG_ENV_FILE, or place .env.local in the primary checkout." >&2
		exit 1
	fi

	mkdir -p "$sdir" "$pdir"
	local log_file="$sdir/server.log"
	: > "$log_file"

	if [[ "$mode" == "preview" ]]; then
		echo "Building static site for preview mode..."
		node -e '
			const fs = require("fs");
			const { spawnSync } = require("child_process");
			const envSource = process.argv[1];
			const cwd = process.argv[2];
			const env = { ...process.env };
			if (envSource !== "process.env") {
				for (const rawLine of fs.readFileSync(envSource, "utf8").split(/\r?\n/)) {
					const line = rawLine.trim();
					if (!line || line.startsWith("#")) continue;
					const eq = line.indexOf("=");
					if (eq === -1) continue;
					const key = line.slice(0, eq).trim();
					let val = line.slice(eq + 1).trim();
					if ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("\x27") && val.endsWith("\x27"))) {
						val = val.slice(1, -1);
					}
					if (!(key in env)) env[key] = val;
				}
			}
			const res = spawnSync("pnpm", ["build"], { cwd, env, stdio: "inherit" });
			process.exit(res.status ?? 1);
		' "$env_source" "$REPO_ROOT"
	fi

	local astro_subcmd="dev"
	if [[ "$mode" == "preview" ]]; then
		astro_subcmd="preview"
	fi

	local pid
	pid="$(node -e '
		const fs = require("fs");
		const { spawn } = require("child_process");
		const [envSource, cwd, logFile, subcmd, port] = process.argv.slice(1);
		const env = { ...process.env };
		if (envSource !== "process.env") {
			for (const rawLine of fs.readFileSync(envSource, "utf8").split(/\r?\n/)) {
				const line = rawLine.trim();
				if (!line || line.startsWith("#")) continue;
				const eq = line.indexOf("=");
				if (eq === -1) continue;
				const key = line.slice(0, eq).trim();
				let val = line.slice(eq + 1).trim();
				if ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("\x27") && val.endsWith("\x27"))) {
					val = val.slice(1, -1);
				}
				if (!(key in env)) env[key] = val;
			}
		}
		const out = fs.openSync(logFile, "a");
		const child = spawn("pnpm", ["exec", "astro", subcmd, "--host", "127.0.0.1", "--port", port], {
			cwd,
			env,
			detached: true,
			stdio: ["ignore", out, out]
		});
		child.unref();
		process.stdout.write(String(child.pid));
	' "$env_source" "$REPO_ROOT" "$log_file" "$astro_subcmd" "$port")"

	local base_url="http://127.0.0.1:${port}"
	local head_sha
	head_sha="$(git -C "$REPO_ROOT" rev-parse --short HEAD)"

	printf '%s' "$pid" > "$sdir/server.pid"
	printf '%s' "$port" > "$sdir/port"
	printf '%s' "$base_url" > "$sdir/base_url"
	printf '%s' "$mode" > "$sdir/mode"
	printf '%s' "$REPO_ROOT" > "$sdir/repo_root"
	printf '%s' "$head_sha" > "$sdir/head_sha"
	printf '%s' "$pdir" > "$sdir/proof_dir"
	printf '%s' "$env_source" > "$sdir/env_source"

	local ready=0
	local attempt
	local probe_file
	probe_file="$(mktemp)"
	for attempt in $(seq 1 40); do
		if ! is_pid_alive "$pid"; then
			rm -f "$probe_file"
			echo "ERROR: Server exited early (PID $pid). Last log lines:" >&2
			tail -n 30 "$log_file" >&2 || true
			rm -rf "$sdir"
			exit 1
		fi
		if curl -fsS --max-time 5 -o "$probe_file" "${base_url}/" 2>/dev/null; then
			if grep -qE "homura('|&#39;)s tech blog" "$probe_file"; then
				ready=1
				break
			fi
		fi
		sleep 1
	done
	rm -f "$probe_file"

	if [[ "$ready" -ne 1 ]]; then
		echo "ERROR: Server at ${base_url} did not become ready within 40 seconds." >&2
		tail -n 30 "$log_file" >&2 || true
		cmd_cleanup --run-id "$RUN_ID" >/dev/null 2>&1 || true
		exit 1
	fi

	printf 'READY url=%s pid=%s mode=%s head=%s env_source=%s proof_dir=%s\n' \
		"$base_url" "$pid" "$mode" "$head_sha" "$env_source" "$pdir"
}

cmd_doctor() {
	while [[ $# -gt 0 ]]; do
		case "$1" in
			--run-id) RUN_ID="$2"; shift 2 ;;
			*) echo "ERROR: Unknown doctor option '$1'." >&2; exit 1 ;;
		esac
	done

	require_orca
	local sdir
	sdir="$(state_dir_for "$RUN_ID")"
	local pid port base_url mode recorded_root head_sha
	pid="$(read_state_var "$sdir" server.pid)"
	port="$(read_state_var "$sdir" port)"
	base_url="$(read_state_var "$sdir" base_url)"
	mode="$(read_state_var "$sdir" mode)"
	recorded_root="$(read_state_var "$sdir" repo_root)"
	head_sha="$(read_state_var "$sdir" head_sha)"

	if ! is_pid_alive "$pid"; then
		echo "DOCTOR FAIL: server PID $pid is not running." >&2
		exit 1
	fi

	if [[ "$recorded_root" != "$REPO_ROOT" ]]; then
		echo "DOCTOR FAIL: recorded repo '$recorded_root' does not match current repo '$REPO_ROOT'." >&2
		exit 1
	fi

	local listeners owned=0 lp pgid
	listeners="$(lsof -t -nP -iTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"
	for lp in $listeners; do
		pgid="$(ps -o pgid= -p "$lp" 2>/dev/null | tr -d ' ')"
		if [[ "$lp" == "$pid" || "$pgid" == "$pid" ]]; then
			owned=1
			break
		fi
	done
	if [[ "$owned" -ne 1 ]]; then
		echo "DOCTOR FAIL: port $port is not owned by launched process group $pid." >&2
		exit 1
	fi

	local tmp_body http_code
	tmp_body="$(mktemp)"
	http_code="$(curl -sS --max-time 10 -o "$tmp_body" -w '%{http_code}' "${base_url}/" || echo "000")"
	if [[ "$http_code" != "200" ]]; then
		rm -f "$tmp_body"
		echo "DOCTOR FAIL: GET ${base_url}/ returned HTTP ${http_code}." >&2
		exit 1
	fi
	if ! grep -qE "homura('|&#39;)s tech blog" "$tmp_body"; then
		rm -f "$tmp_body"
		echo "DOCTOR FAIL: GET ${base_url}/ did not contain expected blog title." >&2
		exit 1
	fi
	local post_link_count
	post_link_count="$(grep -oE 'href="/posts/[^"]+"' "$tmp_body" | sort -u | wc -l | tr -d ' ')"
	rm -f "$tmp_body"
	if [[ "$post_link_count" -lt 1 ]]; then
		echo "DOCTOR FAIL: GET ${base_url}/ rendered zero /posts/<slug> links." >&2
		exit 1
	fi

	if ! "$ORCA_BIN" browser tab list --json >/dev/null 2>&1; then
		echo "DOCTOR FAIL: Orca browser CLI is unreachable." >&2
		exit 1
	fi

	local page_status="none"
	if [[ -f "$sdir/page_id" ]]; then
		local page_id
		page_id="$(cat "$sdir/page_id")"
		if "$ORCA_BIN" browser tab show --page "$page_id" --json >/dev/null 2>&1; then
			page_status="$page_id"
		else
			echo "DOCTOR FAIL: recorded browser tab '$page_id' is no longer open." >&2
			exit 1
		fi
	fi

	printf 'DOCTOR OK url=%s pid=%s mode=%s head=%s post_links=%s page_id=%s\n' \
		"$base_url" "$pid" "$mode" "$head_sha" "$post_link_count" "$page_status"
}

cmd_open() {
	local route="/"
	while [[ $# -gt 0 ]]; do
		case "$1" in
			--path) route="$2"; shift 2 ;;
			--run-id) RUN_ID="$2"; shift 2 ;;
			*) echo "ERROR: Unknown open option '$1'." >&2; exit 1 ;;
		esac
	done

	require_orca
	local sdir base_url
	sdir="$(state_dir_for "$RUN_ID")"
	base_url="$(read_state_var "$sdir" base_url)"

	local tab_json page_id
	tab_json="$("$ORCA_BIN" browser tab create --url "${base_url}${route}" --json)"
	page_id="$(printf '%s' "$tab_json" | node -e '
		const d = JSON.parse(require("fs").readFileSync(0, "utf8"));
		if (!d.ok) { console.error(JSON.stringify(d)); process.exit(1); }
		const id = d.result?.browserPageId || d.result?.tab?.browserPageId || "";
		if (!id) { console.error("Missing browserPageId"); process.exit(1); }
		process.stdout.write(id);
	')"

	printf '%s' "$page_id" > "$sdir/page_id"
	"$ORCA_BIN" browser capture start --page "$page_id" --json >/dev/null
	"$ORCA_BIN" browser wait --page "$page_id" --load load --json >/dev/null || true

	printf 'OPEN page_id=%s url=%s\n' "$page_id" "${base_url}${route}"
}

cmd_discover_routes() {
	while [[ $# -gt 0 ]]; do
		case "$1" in
			--run-id) RUN_ID="$2"; shift 2 ;;
			*) echo "ERROR: Unknown discover-routes option '$1'." >&2; exit 1 ;;
		esac
	done

	local sdir base_url
	sdir="$(state_dir_for "$RUN_ID")"
	base_url="$(read_state_var "$sdir" base_url)"

	node -e '
		async function main() {
			const baseUrl = process.argv[1];
			async function fetchHtml(path) {
				const res = await fetch(baseUrl + path);
				if (!res.ok) throw new Error(`${path} returned HTTP ${res.status}`);
				return res.text();
			}
			const [homeHtml, tagsHtml, seriesHtml] = await Promise.all([
				fetchHtml("/"),
				fetchHtml("/tags"),
				fetchHtml("/series")
			]);
			const extract = (html, re) => [...new Set([...html.matchAll(re)].map(m => m[1]))];
			const posts = extract(homeHtml, /href="(\/posts\/[^"\/?#]+)"/g);
			const tags = extract(tagsHtml, /href="(\/tags\/[^"\/?#]+)"/g);
			const series = extract(seriesHtml, /href="(\/series\/[^"\/?#]+)"/g);
			let codePost = null;
			for (const p of posts.slice(0, 30)) {
				const html = await fetchHtml(p);
				if (html.includes("<pre") && html.includes("<code")) {
					codePost = p;
					break;
				}
			}
			console.log(JSON.stringify({
				baseUrl,
				latestPost: posts[0] || null,
				codePost: codePost || posts[0] || null,
				postCountOnHome: posts.length,
				firstTag: tags[0] || null,
				tagCount: tags.length,
				firstSeries: series[0] || null,
				seriesCount: series.length
			}, null, 2));
		}
		main().catch(err => { console.error(err.message); process.exit(1); });
	' "$base_url"
}

save_orca_screenshot() {
	local subcmd="$1"
	local page_id="$2"
	local dest="$3"
	local shot_json src_path
	shot_json="$("$ORCA_BIN" browser "$subcmd" --page "$page_id" --json)"
	src_path="$(printf '%s' "$shot_json" | node -e '
		const d = JSON.parse(require("fs").readFileSync(0, "utf8"));
		if (!d.ok) { console.error(d.error?.message || JSON.stringify(d)); process.exit(1); }
		const r = d.result || {};
		const candidate = r.path || r.filePath || r.screenshotPath || Object.values(r).find(v => typeof v === "string" && /\.(png|jpe?g)$/i.test(v));
		if (!candidate) { console.error("No screenshot path in response: " + JSON.stringify(r)); process.exit(1); }
		process.stdout.write(candidate);
	')"
	cp "$src_path" "$dest"
}

cmd_capture() {
	local name=""
	local full_page=0
	local explicit_proof_dir="$PROOF_DIR"

	while [[ $# -gt 0 ]]; do
		case "$1" in
			--name) name="$2"; shift 2 ;;
			--full-page) full_page=1; shift ;;
			--run-id) RUN_ID="$2"; shift 2 ;;
			--proof-dir) explicit_proof_dir="$2"; shift 2 ;;
			*) echo "ERROR: Unknown capture option '$1'." >&2; exit 1 ;;
		esac
	done

	if [[ -z "$name" ]]; then
		echo "ERROR: capture requires --name <slug>." >&2
		exit 1
	fi

	require_orca
	local sdir pdir page_id
	sdir="$(state_dir_for "$RUN_ID")"
	pdir="$(resolve_proof_dir "$RUN_ID" "$explicit_proof_dir")"
	page_id="$(read_state_var "$sdir" page_id)"
	mkdir -p "$pdir"

	local png_path="$pdir/${name}.png"
	local aria_path="$pdir/${name}.aria.txt"
	save_orca_screenshot screenshot "$page_id" "$png_path"
	"$ORCA_BIN" browser snapshot --page "$page_id" > "$aria_path"

	local full_path=""
	if [[ "$full_page" -eq 1 ]]; then
		full_path="$pdir/${name}-full.png"
		save_orca_screenshot full-screenshot "$page_id" "$full_path"
	fi

	printf 'CAPTURED screenshot=%s aria=%s' "$png_path" "$aria_path"
	if [[ -n "$full_path" ]]; then
		printf ' full_screenshot=%s' "$full_path"
	fi
	printf '\n'
}

cmd_audit() {
	local route=""
	local name=""
	local viewport="desktop"
	local full_page=0
	local check_links=0
	local max_links="25"
	local explicit_proof_dir="$PROOF_DIR"

	while [[ $# -gt 0 ]]; do
		case "$1" in
			--path) route="$2"; shift 2 ;;
			--name) name="$2"; shift 2 ;;
			--viewport) viewport="$2"; shift 2 ;;
			--full-page) full_page=1; shift ;;
			--check-links) check_links=1; shift ;;
			--max-links) max_links="$2"; shift 2 ;;
			--run-id) RUN_ID="$2"; shift 2 ;;
			--proof-dir) explicit_proof_dir="$2"; shift 2 ;;
			*) echo "ERROR: Unknown audit option '$1'." >&2; exit 1 ;;
		esac
	done

	if [[ -z "$route" || -z "$name" ]]; then
		echo "ERROR: audit requires --path <route> and --name <slug>." >&2
		exit 1
	fi

	require_orca
	local sdir pdir base_url page_id
	sdir="$(state_dir_for "$RUN_ID")"
	pdir="$(resolve_proof_dir "$RUN_ID" "$explicit_proof_dir")"
	base_url="$(read_state_var "$sdir" base_url)"
	page_id="$(read_state_var "$sdir" page_id)"
	mkdir -p "$pdir"

	if [[ "$viewport" == "mobile" ]]; then
		"$ORCA_BIN" browser viewport --page "$page_id" --width 390 --height 844 --mobile --json >/dev/null
	elif [[ "$viewport" == "desktop" ]]; then
		"$ORCA_BIN" browser viewport --page "$page_id" --width 1440 --height 900 --json >/dev/null
	else
		echo "ERROR: --viewport must be 'desktop' or 'mobile'." >&2
		exit 1
	fi

	local before_console_json before_network_json before_console_count before_network_count
	before_console_json="$("$ORCA_BIN" browser console --page "$page_id" --limit 500 --json)"
	before_network_json="$("$ORCA_BIN" browser network --page "$page_id" --limit 500 --json)"
	before_console_count="$(printf '%s' "$before_console_json" | node -e 'const d = JSON.parse(require("fs").readFileSync(0,"utf8")); process.stdout.write(String((d.result?.entries || []).length));')"
	before_network_count="$(printf '%s' "$before_network_json" | node -e 'const d = JSON.parse(require("fs").readFileSync(0,"utf8")); process.stdout.write(String((d.result?.entries || []).length));')"

	local target_url="${base_url}${route}"
	local goto_json
	goto_json="$("$ORCA_BIN" browser goto --page "$page_id" --url "$target_url" --json)"
	"$ORCA_BIN" browser wait --page "$page_id" --load load --json >/dev/null || true

	local dom_expr
	dom_expr='(() => {
		const imgs = Array.from(document.querySelectorAll("img"));
		const brokenImages = imgs
			.filter(img => img.complete && img.naturalWidth === 0)
			.map(img => ({ src: img.getAttribute("src") || "", alt: img.getAttribute("alt") || "" }));
		const internalLinks = [...new Set(
			Array.from(document.querySelectorAll("a[href]"))
				.map(a => a.getAttribute("href") || "")
				.filter(href => href.startsWith("/") && !href.startsWith("//"))
				.map(href => href.split("#")[0])
		)];
		const footer = document.querySelector("footer");
		const footerBottom = footer ? Math.round(footer.getBoundingClientRect().bottom + window.scrollY) : null;
		const docHeight = document.documentElement.scrollHeight;
		const extraBelowFooter = footerBottom !== null ? Math.max(0, docHeight - footerBottom) : null;
		const ogTitle = document.querySelector("meta[property=\"og:title\"]")?.getAttribute("content") || null;
		const ogImage = document.querySelector("meta[property=\"og:image\"]")?.getAttribute("content") || null;
		return {
			url: location.href,
			title: document.title,
			h1: document.querySelector("h1")?.textContent?.trim() || null,
			innerWidth: window.innerWidth,
			clientWidth: document.documentElement.clientWidth,
			scrollWidth: document.documentElement.scrollWidth,
			hasHorizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
			docHeight,
			footerBottom,
			extraBelowFooter,
			imageCount: imgs.length,
			brokenImages,
			codeBlockCount: document.querySelectorAll("pre code").length,
			ogpCardCount: document.querySelectorAll(".not-prose a[target=\"_blank\"]").length,
			katexCount: document.querySelectorAll(".katex").length,
			ogTitle,
			ogImage,
			internalLinks
		};
	})()'

	local eval_json console_json network_json
	eval_json="$("$ORCA_BIN" browser eval --page "$page_id" --expression "$dom_expr" --json)"
	console_json="$("$ORCA_BIN" browser console --page "$page_id" --limit 500 --json)"
	network_json="$("$ORCA_BIN" browser network --page "$page_id" --limit 500 --json)"

	local prefix="${name}-${viewport}"
	local png_path="$pdir/${prefix}.png"
	local aria_path="$pdir/${prefix}.aria.txt"
	local audit_path="$pdir/${prefix}-audit.json"
	local full_path=""

	save_orca_screenshot screenshot "$page_id" "$png_path"
	"$ORCA_BIN" browser snapshot --page "$page_id" > "$aria_path"
	if [[ "$full_page" -eq 1 ]]; then
		full_path="$pdir/${prefix}-full.png"
		save_orca_screenshot full-screenshot "$page_id" "$full_path"
	fi

	node -e '
		const fs = require("fs");
		async function main() {
			const [
				baseUrl, auditPath, pngPath, ariaPath, fullPath,
				checkLinksFlag, maxLinksRaw, beforeConsoleRaw, beforeNetworkRaw,
				gotoRaw, evalRaw, consoleRaw, networkRaw
			] = process.argv.slice(1);
			const gotoData = JSON.parse(gotoRaw);
			const evalData = JSON.parse(evalRaw);
			const consoleData = JSON.parse(consoleRaw);
			const networkData = JSON.parse(networkRaw);
			const beforeConsole = Number(beforeConsoleRaw) || 0;
			const beforeNetwork = Number(beforeNetworkRaw) || 0;
			const maxLinks = Number(maxLinksRaw);

			const dom = JSON.parse(evalData.result.result);
			const allConsoleEntries = consoleData.result?.entries || [];
			const consoleEntries = allConsoleEntries.slice(beforeConsole);
			const consoleErrors = consoleEntries.filter(e => {
				const lvl = String(e.level || e.type || "").toLowerCase();
				return lvl === "error" || lvl === "pageerror";
			});
			const allNetworkEntries = networkData.result?.entries || [];
			const networkEntries = allNetworkEntries.slice(beforeNetwork);
			const failedLocalRequests = networkEntries.filter(e => {
				const url = String(e.url || "");
				const status = Number(e.status || 0);
				return url.startsWith(baseUrl) && (status >= 400 || e.failed === true);
			});

			const brokenLinks = [];
			let checkedLinkCount = 0;
			if (checkLinksFlag === "1") {
				const nonPostLinks = dom.internalLinks.filter(p => !p.startsWith("/posts/"));
				const postLinks = dom.internalLinks.filter(p => p.startsWith("/posts/"));
				const orderedLinks = [...nonPostLinks, ...postLinks];
				const linksToCheck = maxLinks > 0 ? orderedLinks.slice(0, maxLinks) : orderedLinks;
				checkedLinkCount = linksToCheck.length;
				for (const path of linksToCheck) {
					try {
						const res = await fetch(baseUrl + path);
						if (res.status >= 400) brokenLinks.push({ path, status: res.status });
					} catch (err) {
						brokenLinks.push({ path, error: err.message });
					}
				}
			}

			const httpStatus = gotoData.result?.effects?.httpStatus || 200;
			const issues = [];
			if (httpStatus >= 400) issues.push(`Main document returned HTTP ${httpStatus}`);
			if (dom.hasHorizontalOverflow) issues.push(`Horizontal overflow: scrollWidth=${dom.scrollWidth} > clientWidth=${dom.clientWidth}`);
			if (consoleErrors.length > 0) issues.push(`Console errors: ${consoleErrors.length}`);
			if (failedLocalRequests.length > 0) issues.push(`Failed local network requests: ${failedLocalRequests.length}`);
			if (brokenLinks.length > 0) issues.push(`Broken internal links: ${brokenLinks.length}`);
			const brokenLocalImages = dom.brokenImages.filter(img => img.src.startsWith("/") || img.src.startsWith(baseUrl));
			if (brokenLocalImages.length > 0) issues.push(`Broken local images: ${brokenLocalImages.length}`);

			const report = {
				ok: issues.length === 0,
				httpStatus,
				issues,
				dom,
				consoleErrorCount: consoleErrors.length,
				consoleErrors,
				failedLocalRequests,
				checkedLinkCount,
				brokenLinks,
				artifacts: {
					screenshot: pngPath,
					fullScreenshot: fullPath || null,
					ariaSnapshot: ariaPath,
					auditJson: auditPath
				}
			};
			fs.writeFileSync(auditPath, JSON.stringify(report, null, 2));
			console.log(JSON.stringify({
				ok: report.ok,
				url: dom.url,
				title: dom.title,
				viewport: `${dom.clientWidth}x${dom.docHeight}`,
				horizontalOverflow: dom.hasHorizontalOverflow,
				extraBelowFooter: dom.extraBelowFooter,
				images: dom.imageCount,
				brokenImages: dom.brokenImages.length,
				codeBlocks: dom.codeBlockCount,
				consoleErrors: consoleErrors.length,
				failedLocalRequests: failedLocalRequests.length,
				checkedLinks: checkedLinkCount,
				brokenLinks: brokenLinks.length,
				issues,
				artifacts: report.artifacts
			}, null, 2));
			if (!report.ok) process.exit(1);
		}
		main().catch(err => { console.error(err.message); process.exit(1); });
	' "$base_url" "$audit_path" "$png_path" "$aria_path" "$full_path" "$check_links" "$max_links" \
		"$before_console_count" "$before_network_count" "$goto_json" "$eval_json" "$console_json" "$network_json"
}

cmd_cleanup() {
	while [[ $# -gt 0 ]]; do
		case "$1" in
			--run-id) RUN_ID="$2"; shift 2 ;;
			*) echo "ERROR: Unknown cleanup option '$1'." >&2; exit 1 ;;
		esac
	done

	local sdir pdir
	sdir="$(state_dir_for "$RUN_ID")"
	if [[ ! -d "$sdir" ]]; then
		echo "CLEANUP OK: no active state for run_id=$RUN_ID."
		return 0
	fi

	pdir="$(resolve_proof_dir "$RUN_ID" "")"

	if [[ -f "$sdir/page_id" ]] && command -v "$ORCA_BIN" >/dev/null 2>&1; then
		local page_id
		page_id="$(cat "$sdir/page_id")"
		"$ORCA_BIN" browser tab close --page "$page_id" --json >/dev/null 2>&1 || true
		local t
		for t in $(seq 1 6); do
			if ! "$ORCA_BIN" browser tab show --page "$page_id" --json >/dev/null 2>&1; then
				break
			fi
			sleep 0.3
		done
	fi

	if [[ -f "$sdir/server.pid" ]]; then
		local pid
		pid="$(cat "$sdir/server.pid")"
		if is_pid_alive "$pid"; then
			kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
			local i
			for i in $(seq 1 10); do
				if ! is_pid_alive "$pid"; then
					break
				fi
				sleep 0.5
			done
			if is_pid_alive "$pid"; then
				kill -KILL -- "-$pid" 2>/dev/null || kill -KILL "$pid" 2>/dev/null || true
			fi
		fi
	fi

	local port=""
	if [[ -f "$sdir/port" ]]; then
		port="$(cat "$sdir/port")"
	fi

	rm -rf "$sdir"

	if [[ -n "$port" ]] && lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
		echo "CLEANUP WARNING: port $port is still in use by another process." >&2
	fi

	printf 'CLEANUP OK run_id=%s proof_dir_preserved=%s\n' "$RUN_ID" "$pdir"
}

if [[ $# -lt 1 ]]; then
	usage >&2
	exit 1
fi

subcmd="$1"
shift
case "$subcmd" in
	launch) cmd_launch "$@" ;;
	doctor) cmd_doctor "$@" ;;
	open) cmd_open "$@" ;;
	discover-routes) cmd_discover_routes "$@" ;;
	audit) cmd_audit "$@" ;;
	capture) cmd_capture "$@" ;;
	cleanup) cmd_cleanup "$@" ;;
	-h|--help) usage ;;
	*) echo "ERROR: Unknown command '$subcmd'." >&2; usage >&2; exit 1 ;;
esac
