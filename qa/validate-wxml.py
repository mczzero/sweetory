"""WXML 结构与表达式的 XML 兼容性校验（使用项目自带 Python 的 lxml）。"""
from __future__ import annotations

import re
import sys
from pathlib import Path

from lxml import etree

try:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
except Exception:
    pass

ROOT = Path(__file__).resolve().parent.parent / "miniprogram"
WXML = sorted(ROOT.rglob("*.wxml"))
errors: list[str] = []
MUSTACHE = re.compile(r"\{\{.*?\}\}", re.S)
TAG_NAME = re.compile(r"^[A-Za-z_][\w:.-]*$")


def protect_expressions(text: str) -> str:
    def repl(match: re.Match[str]) -> str:
        expr = match.group(0)[2:-2]
        expr = expr.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        return "{{" + expr + "}}"

    return MUSTACHE.sub(repl, text)


def normalize_boolean_attributes(text: str) -> str:
    # WXML 允许 wx:else、scroll-x 等布尔属性不写值；XML 解析前补成 ="true"
    return re.sub(r"(\s)(wx:else|scroll-x|scroll-y|enable-flex)(?=\s|/?>)", r'\1\2="true"', text)


for file in WXML:
    source = file.read_text(encoding="utf-8")
    # 删除注释与空白文本节点不影响标签配对检查
    source = re.sub(r"<!--.*?-->", "", source, flags=re.S)
    source = normalize_boolean_attributes(source)
    wrapped = (
        '<root xmlns:wx="urn:wx" xmlns:bind="urn:bind" xmlns:catch="urn:catch" '
        'xmlns:capture-bind="urn:capture-bind" xmlns:capture-catch="urn:capture-catch">'
        + protect_expressions(source)
        + "</root>"
    )
    try:
        root = etree.fromstring(wrapped.encode("utf-8"))
    except etree.XMLSyntaxError as exc:
        errors.append(f"{file.relative_to(ROOT)} XML 结构错误：{exc}")
        continue

    # 检查 wx:elif / wx:else 必须紧跟在 wx:if 或 wx:elif 后
    for parent in root.iter():
        previous_conditional = False
        for child in parent:
            if not isinstance(child.tag, str):
                continue
            if child.get("wx:elif") is not None or child.get("wx:else") is not None:
                if not previous_conditional:
                    errors.append(f"{file.relative_to(ROOT)} <{child.tag}> 的 wx:elif/wx:else 前没有 wx:if/wx:elif 兄弟节点")
                previous_conditional = True
            else:
                previous_conditional = child.get("wx:if") is not None

    # 检查未闭合的 mustache 与非法标签属性占位
    for tag in root.iter():
        if not isinstance(tag.tag, str):
            continue
        for attr, value in tag.attrib.items():
            if "{{" in value and "}}" not in value:
                errors.append(f"{file.relative_to(ROOT)} 属性 {attr} 的 mustache 未闭合")

print(f"WXML XML 结构检查：{len(WXML)} 个文件")
if errors:
    for error in errors:
        print("  [ERROR]", error)
    print(f"共 {len(errors)} 项失败")
    sys.exit(1)
print("WXML 结构、标签闭合、wx:elif/wx:else 邻接与 mustache 完整性检查全部通过")
