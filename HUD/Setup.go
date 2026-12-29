// Build offline: go build -trimpath -ldflags="-s -w" -o MERIDIAN-HUD-Setup.exe Setup.go
package main

import (
	"bufio"
	"bytes"
	"crypto/sha256"
	"embed"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

//go:embed apps/lua/MERIDIAN_APEX/*
var files embed.FS

const app = "apps/lua/MERIDIAN_APEX"

var scan = bufio.NewReader(os.Stdin)

func prompt(s string) string {
	fmt.Print(s)
	v, _ := scan.ReadString('\n')
	return strings.Trim(strings.TrimSpace(v), "\"")
}
func exists(name string) bool { a, err := os.Stat(name); return err == nil && a.Mode().IsRegular() }
func findAC() string {
	for _, path := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles")} {
		if path == "" {
			continue
		}
		steam := filepath.Join(path, "Steam")
		roots := []string{steam}
		if data, err := os.ReadFile(filepath.Join(steam, "steamapps", "libraryfolders.vdf")); err == nil {
			for _, s := range regexp.MustCompile(`"path"\s+"([^"]+)"`).FindAllSubmatch(data, -1) {
				base := filepath.Clean(strings.ReplaceAll(string(s[1]), `\\`, `\`))
				if len(base) > 2 && base[1] == ':' && filepath.IsAbs(base) {
					roots = append(roots, base)
				}
			}
		}
		for _, p := range roots {
			d := filepath.Join(p, "steamapps", "common", "assettocorsa")
			if exists(filepath.Join(d, "acs.exe")) {
				return d
			}
		}
	}
	return ""
}
func checked(root string, install bool) (string, error) {
	root = filepath.Clean(root)
	if !filepath.IsAbs(root) || !exists(filepath.Join(root, "acs.exe")) {
		return "", errors.New("所选目录下没有找到 acs.exe。请选择初代 Assetto Corsa 的游戏根目录。")
	}
	if install {
		if a, err := os.Stat(filepath.Join(root, "extension", "config")); err != nil || !a.IsDir() {
			return "", errors.New("缺少 extension/config。请先通过 Content Manager 安装并启用 CSP。")
		}
	}
	p := root
	for _, part := range strings.Split(app, "/") {
		p = filepath.Join(p, part)
		a, e := os.Lstat(p)
		if os.IsNotExist(e) {
			continue
		}
		if e != nil {
			return "", e
		}
		if a.Mode()&os.ModeSymlink != 0 || !a.IsDir() {
			return "", fmt.Errorf("目录类型不符或为链接，未更改：%s", p)
		}
	}
	return p, nil
}

// P1 and P2 shipped the same six files. P3 includes a seventh texture.
// Match all files against a single build before replacing its directory.
type fingerprint map[string]struct {
	size int64
	hash string
}

var p1p2 = fingerprint{
	"MERIDIAN_APEX.lua": {10208, "858a75d93b6d53a134a1d6183a1731765cd4e2ab40587afcbfbf55ee772487b1"},
	"icon.png":          {3218, "49221e37e4412d2f687724885fee3dab98441b1cd51220b0aacba01a0e96d9f2"},
	"ink.png":           {114863, "60daf1702093b55c1e182c99cb136f094d54daf9442dad5899cd4d91d1db80e3"},
	"lights.png":        {169734, "104eea8a3b6b015cab08917246c7fd8ffdee48c18de324c296015dc8c037c690"},
	"manifest.ini":      {374, "9f5958095644fba09c6bf15c99e63f206a59eb9af822eeba1d49fef10505e3ac"},
	"surface.png":       {101885, "57fbe8983f145454cb06d29926ac679ed563be35afa82bace82aeb83e92ab985"},
}
var p3 = fingerprint{
	"MERIDIAN_APEX.lua": {33795, "e7f8ce742a25050f536f2fdd618cd35e002aff3d140d2a6a0edb6c4870405f45"},
	"icon.png":          {3218, "49221e37e4412d2f687724885fee3dab98441b1cd51220b0aacba01a0e96d9f2"},
	"ink.png":           {114863, "60daf1702093b55c1e182c99cb136f094d54daf9442dad5899cd4d91d1db80e3"},
	"lights.png":        {169734, "104eea8a3b6b015cab08917246c7fd8ffdee48c18de324c296015dc8c037c690"},
	"manifest.ini":      {401, "27d5deac8f1236ea5d2eab685e2d19cfa80c70ac1da5697eb295baefa5f82b3a"},
	"motion.png":        {212126, "596834fbccc2bdd4ac20a414118cb85f2b06ca770a24959a8b5be0300eba3191"},
	"surface.png":       {101885, "57fbe8983f145454cb06d29926ac679ed563be35afa82bace82aeb83e92ab985"},
}

var p31 = fingerprint{
	"MERIDIAN_APEX.lua": {33797, "93b7b2b3d7897bd85c9c3dfa986bbaa7162e81a525355fc9db2faa5e6d08cad9"},
	"icon.png":          {3218, "49221e37e4412d2f687724885fee3dab98441b1cd51220b0aacba01a0e96d9f2"},
	"ink.png":           {114863, "60daf1702093b55c1e182c99cb136f094d54daf9442dad5899cd4d91d1db80e3"},
	"lights.png":        {169734, "104eea8a3b6b015cab08917246c7fd8ffdee48c18de324c296015dc8c037c690"},
	"manifest.ini":      {418, "e4ff881817f461f5a831a5ca294258b06457bd829f669e8bdb98e8f08b1e7dde"},
	"motion.png":        {197227, "a636cd6521033194c684339dafb5205398f59c63e77ffee7da7516665c1fcaf6"},
	"surface.png":       {101885, "57fbe8983f145454cb06d29926ac679ed563be35afa82bace82aeb83e92ab985"},
}

var p4 = fingerprint{
	"MERIDIAN_APEX.lua": {49907, "bcc4e303883e531d48bc49c1578be82ababe0c291f2533aa1f9e9fa8f09b4fc5"},
	"icon.png":          {3218, "49221e37e4412d2f687724885fee3dab98441b1cd51220b0aacba01a0e96d9f2"},
	"ink.png":           {114863, "60daf1702093b55c1e182c99cb136f094d54daf9442dad5899cd4d91d1db80e3"},
	"lights.png":        {169734, "104eea8a3b6b015cab08917246c7fd8ffdee48c18de324c296015dc8c037c690"},
	"manifest.ini":      {406, "4300d46e9beea2d8f4a4899de554748232088a589d84703b0ac120920aafd02a"},
	"motion.png":        {215553, "dee27cfff987d4c889280b66c51870677e2bdc104f4e20bbe870d9d7f8e2f872"},
	"surface.png":       {101885, "57fbe8983f145454cb06d29926ac679ed563be35afa82bace82aeb83e92ab985"},
}

var p5 = fingerprint{
	"MERIDIAN_APEX.lua": {85438, "b7c4095a5d44de0b18a077836faefffd624690735acb1448327a075fff8aa508"},
	"icon.png":          {3218, "49221e37e4412d2f687724885fee3dab98441b1cd51220b0aacba01a0e96d9f2"},
	"ink.png":           {114863, "60daf1702093b55c1e182c99cb136f094d54daf9442dad5899cd4d91d1db80e3"},
	"lights.png":        {169734, "104eea8a3b6b015cab08917246c7fd8ffdee48c18de324c296015dc8c037c690"},
	"manifest.ini":      {409, "a0a594ada817b901de5d40eef7c09d9e0bbb45304fad06a2503b0f4ade55c662"},
	"motion.png":        {215553, "dee27cfff987d4c889280b66c51870677e2bdc104f4e20bbe870d9d7f8e2f872"},
	"pit.png":           {265636, "fa19d08a02340f2c66c39f598f4bd30609493695002ac1388a5255923c33d8f5"},
	"surface.png":       {101885, "57fbe8983f145454cb06d29926ac679ed563be35afa82bace82aeb83e92ab985"},
}

func matches(dir string, legacy fingerprint) bool {
	files, err := os.ReadDir(dir)
	if err != nil || len(files) != len(legacy) {
		return false
	}
	for _, f := range files {
		baseline, ok := legacy[f.Name()]
		if !ok {
			return false
		}
		name := filepath.Join(dir, f.Name())
		info, err := os.Lstat(name)
		if err != nil || !info.Mode().IsRegular() || info.Size() != baseline.size {
			return false
		}
		b, err := os.ReadFile(name)
		if err != nil || fmt.Sprintf("%x", sha256.Sum256(b)) != baseline.hash {
			return false
		}
	}
	return true
}

func recognizedHUD(dir string) fingerprint {
	// P5 R2 has the same Lua and artwork as 1.0.0. Only the manifest changed.
	r2 := fingerprint{}
	entries, err := files.ReadDir(app)
	if err == nil && len(entries) == 8 {
		for _, entry := range entries {
			name := entry.Name()
			data, err := files.ReadFile(app + "/" + name)
			if err != nil {
				return nil
			}
			item := r2[name]
			item.size = int64(len(data))
			item.hash = fmt.Sprintf("%x", sha256.Sum256(data))
			if name == "manifest.ini" {
				item.size = 427
				item.hash = "b4ed097674b7f7f2df223ca89f6ef9e90b97f09834c048f466bd83c7a3a83212"
			}
			r2[name] = item
		}
		if matches(dir, r2) {
			return r2
		}
	}
	if matches(dir, p5) {
		return p5
	}
	if matches(dir, p4) {
		return p4
	}
	if matches(dir, p31) {
		return p31
	}
	if matches(dir, p3) {
		return p3
	}
	if matches(dir, p1p2) {
		return p1p2
	}
	return nil
}
func upgradeHUD(dst, stage string) error {
	legacy := recognizedHUD(dst)
	if legacy == nil {
		return errors.New("检测到改动，已保留现有目录。请退出游戏并核对文件。")
	}
	holding, err := os.MkdirTemp(filepath.Dir(dst), ".meridian-previous-")
	if err != nil {
		return err
	}
	defer os.Remove(holding) // Only removes an empty temporary directory.
	backup := filepath.Join(holding, "MERIDIAN_APEX")
	if err = os.Rename(dst, backup); err != nil {
		return err
	}
	if !matches(backup, legacy) {
		err = errors.New("原有目录在安装过程中发生变化。")
	} else {
		err = os.Rename(stage, dst)
	}
	if err != nil {
		if restore := os.Rename(backup, dst); restore != nil {
			return fmt.Errorf("升级中止。旧版已保存在 %s，请手动还原。%v", backup, restore)
		}
		return fmt.Errorf("升级未完成。已还原旧版。%v", err)
	}
	if matches(backup, legacy) {
		for name := range legacy {
			if err = os.Remove(filepath.Join(backup, name)); err != nil {
				break
			}
		}
	}
	if err = os.Remove(backup); err != nil {
		fmt.Println("旧版本的残余文件保留在", backup)
	}
	return nil
}

func apply(root string, install bool) error {
	dst, err := checked(root, install)
	if err != nil {
		return err
	}
	set, err := files.ReadDir(app)
	if err != nil {
		return err
	}
	if install {
		_, lookup := os.Lstat(dst)
		upgrade := !os.IsNotExist(lookup)
		if upgrade && recognizedHUD(dst) == nil {
			return errors.New("目标已存在，且不是未改动的 P1、P2、P3、P3.1、P4、P5 或 P5 R2。未覆盖。重装请先备份移走原目录。")
		}
		parent := filepath.Dir(dst)
		if err = os.MkdirAll(parent, 0755); err != nil {
			return err
		}
		stage, e := os.MkdirTemp(parent, ".meridian-staging-")
		if e != nil {
			return e
		}
		defer os.RemoveAll(stage)
		for _, f := range set {
			data, e := files.ReadFile(app + "/" + f.Name())
			if e != nil {
				return e
			}
			if e = os.WriteFile(filepath.Join(stage, f.Name()), data, 0644); e != nil {
				return e
			}
		}
		if upgrade {
			return upgradeHUD(dst, stage)
		}
		if e = os.Rename(stage, dst); e != nil {
			return e
		}
		return nil
	}
	local, err := os.ReadDir(dst)
	if err != nil {
		return err
	}
	if len(local) != len(set) {
		return errors.New("文件数有变化，已保留整个目录。请核查并手动移出额外文件后重试。")
	}
	for _, f := range set {
		name := filepath.Join(dst, f.Name())
		a, e := os.Lstat(name)
		if e != nil || !a.Mode().IsRegular() {
			return errors.New("现有目录与本版本不一致，已原样保留。")
		}
		expected, e := files.ReadFile(app + "/" + f.Name())
		if e != nil {
			return e
		}
		if int64(len(expected)) != a.Size() {
			return fmt.Errorf("已改动，未删除：%s", name)
		}
		actual, e := os.ReadFile(name)
		if e != nil {
			return e
		}
		if !bytes.Equal(expected, actual) {
			return fmt.Errorf("已改动，未删除：%s", name)
		}
	}
	for _, f := range set {
		if err = os.Remove(filepath.Join(dst, f.Name())); err != nil {
			return err
		}
	}
	return os.Remove(dst)
}
func run() error {
	op := "install"
	if len(os.Args) > 1 {
		op = os.Args[1]
	}
	if op != "install" && op != "remove" {
		return errors.New("Use Install.cmd or Remove.cmd.")
	}
	install := op == "install"
	action := "安装"
	if !install {
		action = "卸载"
	}
	fmt.Println("MERIDIAN  /  APEX  1.0.0     •     CSP HUD")
	fmt.Println("\n请先退出游戏。只会" + action + "游戏内 HUD 和本机进站状态传输组件。车辆文件、游戏设置与其他应用均保持原样。")
	if install {
		fmt.Println("HUD 窗口隐藏后，Lua 脚本仍会按帧把本车进站状态写入本机共享内存，供桌面程序读取。")
	}
	path := findAC()
	if path != "" {
		fmt.Println("\n检测到", path)
		fmt.Println("按回车使用此目录，或粘贴另一个游戏目录。")
	} else {
		fmt.Println("\n请粘贴包含 acs.exe 的游戏根目录，可从资源管理器拖入。")
	}
	v := prompt("AC > ")
	if v != "" {
		path = v
	}
	if path == "" {
		return errors.New("没有选择路径。")
	}
	if strings.EqualFold(filepath.Base(path), "acs.exe") {
		path = filepath.Dir(path)
	}
	target, err := checked(path, install)
	if err != nil {
		return err
	}
	if install && recognizedHUD(target) != nil {
		action = "升级到 1.0.0"
		fmt.Println("发现未改动的 P1 / P2 / P3 / P3.1 / P4 / P5 / P5 R2。确认后会替换该旧版 HUD。")
	}
	fmt.Println("\n"+action+"位置：", target)
	if !strings.EqualFold(prompt("输入 Y 确认"+action+"，或直接回车取消 > "), "Y") {
		fmt.Println("已取消。")
		return nil
	}
	if err = apply(path, install); err != nil {
		return err
	}
	if install {
		fmt.Println("\n安装完成。进入驾驶画面，在右侧应用栏打开 MERIDIAN APEX。")
	} else {
		fmt.Println("\n已移除 MERIDIAN APEX 游戏内 HUD。")
	}
	return nil
}
func main() {
	if e := run(); e != nil {
		fmt.Println("\n未完成。", e)
		os.Exit(1)
	}
}
