/**
 * 作者信息、官方主页与防倒卖免责声明配置
 * （后续想改主页或 B 站地址，直接改这里即可全站同步生效！）
 */
export const AUTHOR_PROFILE = {
  id: 'Douzillaa',
  tagline: '绘画与独立游戏工坊',
  appVersion: 'v2.0',
  websiteUrl: 'https://douzillaa.art/',
  websiteLabel: 'douzillaa.art',
  githubUrl: 'https://github.com/Biiiikooo/chromatic-harmonica',
  githubHandle: 'Biiiikooo',
  bilibiliUrl: 'https://b23.tv/nQglX2l',
  bilibiliLabel: 'B站主页',
};

export const ANTI_RESALE_NOTICE = {
  headline: '永久免费开源 · 谨防倒卖受骗',
  summary:
    '本应用由个人开发者 Douzillaa 免费开源分享，从未授权任何个人、店铺或社群在闲鱼、淘宝、拼多多、小红书、微信群等渠道有偿售卖或收费代装。如果你是花钱买到的，请立刻申请退款并举报倒卖者！',
  clauses: [
    '唯一官方发布渠道为 GitHub（Biiiikooo/chromatic-harmonica）与个人站点（douzillaa.art），其余任何付费版本均与作者无关。',
    '本工具仅供个人半音阶口琴自学与兴趣交流使用，按“现状”免费提供，作者不对任何第三方二次打包、篡改、倒卖或不当使用产生的经济损失及纠纷承担责任。',
    '内置曲库均选自公版无版权作品；用户自行编写或导入的 .txt 曲谱与练琴记录仅保存在你自己的设备本地，不上传任何服务器。',
    '严禁抹除作者署名、严禁将本项目打包倒卖或用于任何欺诈引流行为。',
  ],
};
