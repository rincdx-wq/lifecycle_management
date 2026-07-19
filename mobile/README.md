# LifeLine Mobile (Expo)

Expo SDK 54 + React Native + TypeScript + expo-sqlite による LifeLine MVP のモバイル確認用アプリです。

## 実装範囲

- ホーム画面
  - 期限が近いアイテム
  - 期限不明のアイテム
  - 登録済みアイテム一覧
- 新規登録画面
  - 名前
  - カテゴリ
  - 購入日
  - 開封日
  - 使用開始日
  - 目標日
  - メモ
- アイテム詳細画面
  - 登録情報
  - イベント履歴
  - 複数の目標日
- サンプルデータ
  - 防災用品、交換品、期限不明アイテム
- ローカル保存
  - React Native 内では既存 Node.js 用 `node:sqlite` を使わず、`expo-sqlite` を使用します。

## 今回実装していないもの

- OCR
- ローカル通知
- 写真撮影または写真選択
- クラウド同期
- 安全性、使用可否、故障、医療判断の断定

## Android 実機で Expo Go を使って起動する手順

1. Android 端末に **Expo Go** をインストールします。
2. このリポジトリを取得し、モバイルアプリのディレクトリへ移動します。

   ```bash
   cd mobile
   ```

3. 依存関係をインストールします。

   ```bash
   npm install
   ```

4. Expo 開発サーバーを起動します。

   ```bash
   npm run start
   ```

5. ターミナルまたはブラウザに表示される QR コードを Android の Expo Go で読み取ります。
6. 同じネットワークで接続できない場合は、Expo の表示から Tunnel 接続へ切り替えてください。

## 開発時の確認コマンド

```bash
cd mobile
npm run typecheck
npm run doctor
npm run start
```

## データについて

初回起動時に `lifeline.db` を作成し、サンプルデータを投入します。既存データがある場合はサンプルの再投入を行いません。

日付は MVP の簡易実装として `YYYY-MM-DD` 文字列入力です。未入力でも保存でき、目標日が未入力の場合は「期限不明のアイテム」としてホームに表示されます。

## SDK バージョン

Expo SDK 54 系に合わせて、`expo` は `~54.0.0`、`react` は `19.1.0`、`react-native` は `0.81.5`、`expo-sqlite` は `~16.0.10` を指定しています。
