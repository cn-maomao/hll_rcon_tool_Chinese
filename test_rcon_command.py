"""
测试原生 RCON 控制台命令功能

使用方法:
    python test_rcon_command.py
    
注意：
    需要配置好 config.env 文件才能运行
"""

import os
import sys
import django

# 设置 Django 环境
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "rconweb.settings")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
django.setup()

from rcon.api_commands import get_rcon_api


def test_send_rcon_command():
    """测试发送原生 RCON 命令"""
    rcon_api = get_rcon_api()
    
    print("=" * 60)
    print("测试 1: 获取服务器信息 (GetServerInformation)")
    print("=" * 60)
    
    result = rcon_api.send_rcon_command(
        command="GetServerInformation",
        arguments={"Name": "session", "Value": ""}
    )
    
    print(f"成功：{result['success']}")
    print(f"命令：{result['command']}")
    if result['success']:
        print(f"服务器名称：{result['result'].get('serverName', 'N/A')}")
    else:
        print(f"错误：{result.get('error', 'Unknown error')}")
    
    print("\n")
    print("=" * 60)
    print("测试 2: 获取当前地图 (GetCurrentMap)")
    print("=" * 60)
    
    result = rcon_api.send_rcon_command(
        command="GetCurrentMap",
        arguments=""
    )
    
    print(f"成功：{result['success']}")
    print(f"命令：{result['command']}")
    if result['success']:
        print(f"当前地图：{result['result']}")
    else:
        print(f"错误：{result.get('error', 'Unknown error')}")
    
    print("\n")
    print("=" * 60)
    print("测试 3: 获取玩家列表 (GetPlayerIds)")
    print("=" * 60)
    
    result = rcon_api.send_rcon_command(
        command="GetPlayerIds",
        arguments=""
    )
    
    print(f"成功：{result['success']}")
    print(f"命令：{result['command']}")
    if result['success']:
        players = result['result'].get('playerIds', [])
        print(f"在线玩家数：{len(players)}")
        if players:
            print("玩家列表:")
            for player in players[:5]:  # 只显示前 5 个
                print(f"  - {player['name']} ({player['iD']})")
            if len(players) > 5:
                print(f"  ... 还有 {len(players) - 5} 个玩家")
    else:
        print(f"错误：{result.get('error', 'Unknown error')}")
    
    print("\n")
    print("=" * 60)
    print("测试 4: 发送消息 (Say)")
    print("=" * 60)
    
    result = rcon_api.send_rcon_command(
        command="Say",
        arguments="【测试消息】RCON 原生控制台功能测试",
        by="测试脚本"
    )
    
    print(f"成功：{result['success']}")
    print(f"命令：{result['command']}")
    if result['success']:
        print("消息发送成功！")
    else:
        print(f"错误：{result.get('error', 'Unknown error')}")
    
    print("\n")
    print("=" * 60)
    print("所有测试完成！")
    print("=" * 60)


if __name__ == "__main__":
    try:
        test_send_rcon_command()
    except Exception as e:
        print(f"\n❌ 测试失败：{e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
