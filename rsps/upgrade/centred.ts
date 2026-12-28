/** Big item pictures start here: twice the usual 36x32. Smaller ones stay where the game puts them. */
const BIG = [72, 64];

/**
 * The same picture with what is drawn on it right in the middle. The game places an item for its square in the
 * backpack, where a sword may lean to a side; in the middle of the upgrading wheel that shows.
 */
export function centred(picture: HTMLCanvasElement): HTMLCanvasElement {
    const { width, height } = picture;
    if (width < BIG[0] || height < BIG[1]) return picture;
    const pixels = picture.getContext("2d")?.getImageData(0, 0, width, height).data;
    if (!pixels) return picture;
    let left = width, right = -1, top = height, bottom = -1;
    for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] === 0) continue;
        const x = ((i - 3) / 4) % width, y = Math.floor((i - 3) / 4 / width);
        left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    if (right < 0) return picture;
    const middle = document.createElement("canvas");
    middle.width = width;
    middle.height = height;
    middle.getContext("2d")?.drawImage(picture, Math.round((width - 1 - left - right) / 2), Math.round((height - 1 - top - bottom) / 2));
    return middle;
}
