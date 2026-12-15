import{exec as e,window as t}from"herdr";const n=5e3,r=512e3,i=1e4,a=20001,o=2048,s=4e5,c=`Cannot list this folder`,l=new Set([`end`,`error`,`missing`]);function u(e=!1){let t=Error(c);return e&&(t.code=`ENOENT`),t}const d=`
size=0
for folder do
  if [ ! -e "$folder" ]; then
    parent=\${folder%/*}
    [ "$parent" = "$folder" ] && parent=.
    [ -n "$parent" ] || parent=/
    if [ -r "$parent" ] && [ -x "$parent" ]; then printf 'missing\\0'; else printf 'error\\0'; fi
    continue
  fi
  if [ ! -d "$folder" ] || [ ! -r "$folder" ] || [ ! -x "$folder" ]; then
    printf 'error\\0'
    continue
  fi
  n=0
  for p in "$folder"/* "$folder"/.[!.]* "$folder"/..?*; do
    [ -e "$p" ] || [ -L "$p" ] || continue
    name=\${p##*/}
    [ "$name" = .git ] && continue
    if [ -L "$p" ]; then if [ -d "$p" ]; then kind=L; else kind=l; fi; elif [ -d "$p" ]; then kind=d; else kind=f; fi
    printf '%s\\0%s\\0' "$kind" "$name"
    size=$((size + 4 * \${#name} + 3))
    n=$((n + 1))
    [ "$n" -lt 501 ] || break
  done
  printf 'end\\0'
  [ "$size" -lt ${r} ] || break
done
`,f=`
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
& {
  $results = [Collections.Generic.List[object]]::new()
  $size = 0
  foreach ($folder in $args) {
    try {
      $entries = @(Get-ChildItem -LiteralPath $folder -Force -ErrorAction Stop |
        Where-Object Name -ne '.git' | Select-Object -First 501 | ForEach-Object {
          @{ name=$_.Name; dir=($_.PSIsContainer -and (-not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -or -not $_.LinkType -or ($_.Target -and [IO.Directory]::Exists(([IO.Path]::Combine([IO.Path]::GetDirectoryName($_.FullName), $_.Target[0])))))); link=($_.LinkType -ne $null) }
        })
      $results.Add($entries)
      foreach ($entry in $entries) { $size += 6 * $entry.name.Length + 50 }
    } catch {
      if ($_.CategoryInfo.Category -eq 'ObjectNotFound') { $results.Add(@{ missing=$true }) } else { $results.Add($_.Exception.Message) }
      $size += 6 * $_.Exception.Message.Length
    }
    if ($size -ge ${r}) { break }
  }
  ConvertTo-Json -InputObject $results.ToArray() -Depth 4 -Compress
}`;function p(e){let t=[],n=[],r=e.split(`\0`);for(let e=0;e<r.length-1;e++){let i=r[e];if(l.has(i))t.push(i===`end`?n:u(i===`missing`)),n=[];else if((i===`d`||i===`L`||i===`l`||i===`f`)&&e+1<r.length-1)n.push({name:r[++e],dir:i===`d`||i===`L`,link:i===`L`||i===`l`});else throw Error(c)}return t}async function m(t,n,r){let i=t.map(e=>`'${e.replace(/['‘’‚‛]/g,`$&$&`)}'`).join(` `),a=await e(`powershell`,[`-NoProfile`,`-Command`,`${f} ${i}`],_(n,r));if(a.code!==0)throw Error(a.stderr||c);let o=JSON.parse(a.stdout);if(!Array.isArray(o))throw Error(c);return o.map(e=>{if(typeof e==`string`)return Error(e);if(typeof e==`object`&&e&&`missing`in e&&e.missing===!0)return u(!0);if(!Array.isArray(e)||!e.every(h))throw Error(c);return e})}function h(e){return typeof e==`object`&&!!e&&`name`in e&&typeof e.name==`string`&&`dir`in e&&typeof e.dir==`boolean`&&`link`in e&&typeof e.link==`boolean`}function g(e,t){let n=0,r=t;for(;r<e.length&&(n+=e[r].length+3,!(r>t&&n>12e3));r++);return e.slice(t,r)}function _(e,t){return t===void 0?{on:e}:{on:e,timeout:t}}async function*v(n,r,i){let a=!r&&t()?.platform===`windows`;for(let t=0;t<n.length;){let o=g(n,t),s;if(a)s=await m(o,r,i);else try{let t=await e(`sh`,[`-c`,d,`files`,...o],_(r,i));if(t.code!==0)throw Error(t.stderr||c);s=p(t.stdout)}catch(e){if(!r||!String(e).includes(`cannot start sh: program not found`))throw e;a=!0;continue}if(!s.length||s.length>o.length)throw Error(c);yield*s,t+=s.length}}export{s as a,o as i,n,i as o,a as r,v as t};