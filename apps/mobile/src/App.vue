<script setup lang="ts">
import { onLaunch, onShow, onHide } from '@dcloudio/uni-app';

onLaunch(() => {
  console.log('EchoChat launched');
});

onShow(() => {
  console.log('EchoChat shown');
});

onHide(() => {
  console.log('EchoChat hidden');
});
</script>

<style lang="scss">
page {
  min-height: 100%;
  background: #f6f7fb;
  color: #151922;
  font-family:
    Inter,
    -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    'PingFang SC',
    'Microsoft YaHei',
    sans-serif;
}
</style>
